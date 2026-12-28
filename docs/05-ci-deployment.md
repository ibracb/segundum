# Continuous integration and deployment

This document describes the continuous integration pipeline built with GitHub Actions and how SegundUM is deployed.

## Continuous integration

The project has **six GitHub Actions workflows**, one per service (the 5 microservices and the web application) in [`.github/workflows/`](../.github/workflows/), so that each one is verified independently.

### Triggers

Each workflow runs on the `push` and `pull request` events on the `main` branch, and applies **path filters**: it is only triggered when the code of its service changes (or the workflow file itself), so that a change in one service does not trigger the verification of the others.

### Steps of a Java workflow

The four Java workflows (`user-service`, `product-service`, `sale-service` and `api-gateway`) follow the same steps on an `ubuntu-24.04` runner:

1. **Checkout** of the repository.
2. **JDK 11 setup** (Temurin distribution).
3. **Maven dependency cache** (`~/.m2`, keyed by the hash of the `pom.xml` files).
4. **Build and tests** with `mvn -B clean package` in the service folder (runs the unit tests and generates the JaCoCo coverage report).
5. **Upload of the coverage report** as an artifact of the run, even if the tests fail (`if: always()`).
6. **Verification of the packaged artifact**: the WAR in `user-service`, the JAR in the rest.

### Steps of the .NET workflow

The `rating-service` workflow runs on the same type of runner:

1. **Checkout** of the repository.
2. **.NET 8 SDK setup**.
3. **NuGet dependency cache** (`~/.nuget/packages`).
4. **Tests with coverage**: `dotnet test` in Release mode with the XPlat coverage collection (coverlet), it builds the solution before running them.
5. **Upload of the coverage report** as an artifact, even if the tests fail.
6. **Publish of the service** (`dotnet publish`) and verification of the output.

### Steps of the Node.js workflow

The `web` workflow runs on the same type of runner:

1. **Checkout** of the repository.
2. **Node.js 24 setup** with npm caching (keyed by the hash of `apps/web/package-lock.json`).
3. **Install dependencies** (`npm ci`), which installs both the Express server dependencies and the React client workspace declared in `apps/web/package.json`.
4. **Build** (`npm run build`), which compiles the React account panel with Vite. The web application has no test suite yet, so the build is its verification.

### Summary

| Workflow | Verifies | Coverage | Artifact |
| --- | --- | --- | --- |
| `user-service` | Build, unit tests | JaCoCo | WAR |
| `product-service` | Build, unit tests | JaCoCo | JAR |
| `sale-service` | Build, unit tests | JaCoCo | JAR |
| `api-gateway` | Build, unit tests | JaCoCo | JAR |
| `rating-service` | Build, unit tests | coverlet (XPlat) | .NET publish |
| `web` | Build (server + React panel) | — | — |

> Note: the path filters only take into account the service code and the workflow file itself. Changes that only affect documentation do not trigger the verification of any service.

> Note: the continuous integration only covers the individual verification of each microservice. The end-to-end tests with the Postman collection are not run in CI because they would require bringing up the whole backend.

## Deployment

The deployment of the whole backend is done with Docker Compose. First, the official MySQL, MongoDB and RabbitMQ images are pulled from Docker Hub (along with phpMyAdmin and Mongo Express, as applicable). Then, the images of the 5 microservices are **built from source code** with their respective Dockerfile. Finally, once all the images are available, the container start-up procedure begins.

### Deployment modes

| Mode | What it brings up |
| --- | --- |
| Production | MySQL, MongoDB, RabbitMQ and the 5 microservices (gateway on port 8090) |
| Development | Everything related to production mode, plus: exposure of each microservice on localhost, Swagger enabled and the management panels (phpMyAdmin, Mongo Express and the RabbitMQ panel) |

The configuration of the whole deployment (credentials, internal routes, JWT secret) is injected via environment variables from a `.env` file.

### Orchestration

- **Healthchecks:** the three infrastructure containers and the five microservices declare a healthcheck, and every `depends_on` waits for the dependency to be `healthy` before starting. The infrastructure ones use their native check and allow up to 4 minutes of margin, intended for the first start-up, in which MySQL runs the initialisation scripts included in the repository. The microservices check that their port responds and allow 30 seconds.
- **Volumes:** data persists in named volumes (`mysql_data`, `mongodb_data`, `rabbitmq_data`). `docker compose down -v` removes them (total data loss).
- **Network:** the services and the databases share an internal network. In production, only `api-gateway` is published on the host. In development, the other four microservices are also published, restricted to `127.0.0.1` (all five backend services in total), along with the panels. The databases are not accessible from outside the container network.

The three infrastructure containers do not wait for anything, so they start first. Then the five microservices start, each one when its dependencies are `healthy`:

| Container | Waits for `healthy` |
| --- | --- |
| `user-service` | `mysql`, `rabbitmq` |
| `product-service` | `mysql`, `mongodb`, `rabbitmq` |
| `sale-service` | `mysql`, `mongodb`, `rabbitmq`, `user-service`, `product-service` |
| `rating-service` | `mongodb`, `rabbitmq`, `sale-service` |
| `api-gateway` | `user-service`, `product-service`, `sale-service`, `rating-service` |

Only with `compose.dev.yaml` are the management panels added to the same network: `phpmyadmin` waits for `mysql` and `mongo-express` waits for `mongodb`.

### Web application

The web application (`web`, port `3000`) is outside the default backend Compose stack. It can be started in Docker with the `web` profile (`--profile web`) or run locally with Node.js against the running backend.

> Continuous integration and deployment can be verified together: every `push` to `main` validates the microservices with the same `mvn` / `dotnet test` commands that would run locally, and Docker Compose builds exactly the same pieces that it would deploy on any server.
