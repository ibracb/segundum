# SegundUM

<p align="center">
  <img src="apps/web/public/img/favicon.svg" alt="SegundUM logo" width="128">
</p>

> Marketplace for buying and selling second-hand goods: browse products, list and manage your own, make offers and rate other users.

![Java](https://img.shields.io/badge/Java-11-orange?style=flat&logo=openjdk&logoColor=white)
![C#](https://img.shields.io/badge/C%23-512BD4?style=flat&logo=csharp&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?style=flat&logo=javascript&logoColor=black)
![Node.js](https://img.shields.io/badge/Node.js-24%20LTS-5FA04E?style=flat&logo=nodedotjs&logoColor=white)
![JAX-RS](https://img.shields.io/badge/JAX--RS-Jersey%202.41-007396?style=flat)
![Spring Boot](https://img.shields.io/badge/Spring%20Boot-2.2.10.RELEASE%20and%202.6.1-6DB33F?style=flat&logo=springboot&logoColor=white)
![.NET](https://img.shields.io/badge/.NET-8.0-512BD4?style=flat&logo=dotnet&logoColor=white)
![Express](https://img.shields.io/badge/Express-5.1-000000?style=flat&logo=express&logoColor=white)
![MySQL](https://img.shields.io/badge/MySQL-8.0-4479A1?style=flat&logo=mysql&logoColor=white)
![MongoDB](https://img.shields.io/badge/MongoDB-8.0-47A248?style=flat&logo=mongodb&logoColor=white)
![RabbitMQ](https://img.shields.io/badge/RabbitMQ-3.13-FF6600?style=flat&logo=rabbitmq&logoColor=white)
![React](https://img.shields.io/badge/React-18-61DAFB?style=flat&logo=react&logoColor=black)
![HBS](https://img.shields.io/badge/HBS-Handlebars-F0772B?style=flat&logo=handlebarsdotjs&logoColor=white)
![Bootstrap](https://img.shields.io/badge/Bootstrap-5.3-7952B3?style=flat&logo=bootstrap&logoColor=white)
![Docker](https://img.shields.io/badge/Docker%20Compose-2496ED?style=flat&logo=docker&logoColor=white)

## Overview

SegundUM is an app for buying and selling second-hand goods, where users register with an email address and password and act as buyers and/or sellers: they can list items that follow their own lifecycle, initiate sales that progress through a specific sequence of statuses, and rate the other party involved in the sale once it has been completed.

```mermaid
flowchart LR
    Browser["Browser<br/>Handlebars + React"]
    Web["Web application<br/>Express :3000"]
    Gateway["API Gateway<br/>Spring Boot + Zuul :8090"]
    Services["Domain microservices<br/>Users · Products · Sales · Ratings"]
    Data["Infrastructure<br/>MySQL · MongoDB · RabbitMQ"]

    Browser -->|"HTTP"| Web
    Web -->|"REST /api"| Gateway
    Gateway -->|"REST"| Services
    Services <-->|"events and projections"| Data
```

## Project status

> [!NOTE]
> This is the full version of SegundUM. The initial prototype can be found at [ibracb/segundum-preview](https://github.com/ibracb/segundum-preview).

## Project structure

```
segundum/
├── .github/
│   └── workflows/                 # CI of each app (GitHub Actions)
├── apps/
│   ├── api-gateway/               # API Gateway microservice
│   ├── product-service/           # Product microservice
│   ├── sale-service/              # Sale microservice
│   ├── user-service/              # User microservice
│   ├── rating-service/            # Rating microservice
│   └── web/                       # Web application
├── db/                            # SQL initialisation scripts
├── docs/                          # Additional documentation
├── postman/
│   ├── collections/               # Postman test collections
│   └── environments/              # Postman environments
├── scripts/                       # Test data scripts
├── .env.example                   # Example environment variables
├── .gitattributes                 # Git attributes configuration
├── .gitignore                     # Files ignored by Git
├── compose.dev.yaml               # Docker Compose (development)
├── compose.yaml                   # Docker Compose (production)
└── README.md                      # Main documentation
```

## Requirements

- **Docker** and **Docker Compose**: check with `docker --version` and `docker compose version`
- **Node.js 24 or higher (optional)**: check with `node --version`. Only needed for the local seed [scripts/seed.js](scripts/seed.js) and the *Web application outside Docker* modes (see [Start-up instructions](#start-up-instructions)). Not required for Docker deployments.

## Installation

Clone the repository:

```bash
git clone https://github.com/ibracb/segundum.git
cd segundum
```

## Configuration

Copy the [example environment file](.env.example) and edit credentials as you want:

```bash
cp .env.example .env
```

Values that **you must set** before starting:

- **`JWT_SECRET`**: the secret used to sign and verify JWTs, shared by all services. You can generate it using `openssl rand -base64 32` (it must be a valid 32-byte Base64 string).
- **`MYSQL_ROOT_PASSWORD`**: required, as MySQL will not start without it.
- **`USER_SERVICE_DATASOURCE_*`, `PRODUCT_SERVICE_DATASOURCE_*` and `SALE_SERVICE_DATASOURCE_*`**: set every `USERNAME` to `root` and every `PASSWORD` to the value of `MYSQL_ROOT_PASSWORD`. The initialisation scripts do not create any other MySQL user.
- **`RABBITMQ_DEFAULT_USER` / `RABBITMQ_DEFAULT_PASS`**: username and password the services use to connect to the RabbitMQ event bus (they also serve to access the management panel).
- **`MONGO_EXPRESS_BASICAUTH_USERNAME` / `MONGO_EXPRESS_BASICAUTH_PASSWORD`** (development only): access to Mongo Express.
- **`WEB_COOKIE_SECRET`**: the secret used to sign the web application’s session cookies.

> **Note:** Neither the databases (MySQL, MongoDB) nor the messaging broker (RabbitMQ) are published on the host; they are only accessible from the containers. In development, the management interfaces are exposed (phpMyAdmin, Mongo Express and the RabbitMQ panel).

## Start-up instructions

The complete system consists of the **backend** (MySQL + MongoDB + RabbitMQ + the 5 microservices) and the **web application**. Every start-up mode leaves both up and is a combination of two axes:

- **Environment:** production (`compose.yaml`) or development (`compose.yaml` + `compose.dev.yaml`).
- **Web application:** with Docker (the `web` profile) or with Node.js locally.

### Production

#### Everything in Docker

```bash
docker compose --profile web up -d --build
```

Brings up MySQL + MongoDB + RabbitMQ, the 5 microservices and the web application at http://localhost:3000, with the gateway at http://localhost:8090/api.

#### Web application outside Docker

To develop the web application without rebuilding the container on every change: the backend runs in Docker and the web application runs directly with Node.js.

**1. Backend**, without `--profile web` (the web application runs separately):

```bash
docker compose up -d --build
```

**2. Web application** (Node.js 24 or higher):

```bash
cd apps/web
npm ci
npm run build
npm start
```

The application loads the root `.env` (the same one Docker Compose uses): you only need `WEB_COOKIE_SECRET` filled in under [Configuration](#configuration).

### Development

#### Everything in Docker

```bash
docker compose -f compose.yaml -f compose.dev.yaml --profile web up -d --build
```

Adds to the above Swagger UI, phpMyAdmin, Mongo Express and the RabbitMQ panel (see [Web access](#web-access)).

#### Web application outside Docker

To develop the web application without rebuilding the container on every change: the backend runs in Docker and the web application runs directly with Node.js.

**1. Backend**, without `--profile web` (the web application runs separately):

```bash
docker compose -f compose.yaml -f compose.dev.yaml up -d --build
```

**2. Web application** (Node.js 24 or higher):

```bash
cd apps/web
npm ci
npm run build
npm run dev
```

The application loads the root `.env` (the same one Docker Compose uses): you only need `WEB_COOKIE_SECRET` filled in under [Configuration](#configuration).

> **Note:** On the first Docker start-up, MySQL runs the initialisation scripts included in the [db/](db) directory, and the MySQL, MongoDB and RabbitMQ *healthchecks* allow up to 4 minutes of margin, so the services may take a while to become `healthy`.

### Accounts and test data

On the first start-up, [db/init-users.sql](db/init-users.sql) always creates an administrator account:

| Email | Password |
| --- | --- |
| `admin@segundum.com` | `admin123` |

> [!WARNING]
> These credentials are public. Do not use this account as it is outside a local environment.

#### Demo data (optional)

A fresh start-up leaves the catalogue empty (only the administrator and categories remain). If you want demo data to browse the application, run the seeding process as a separate step (with the system already up and running):

```bash
docker compose --profile seed run --rm seed
```

In development mode, add the same files as in its `up`:

```bash
docker compose -f compose.yaml -f compose.dev.yaml --profile seed run --rm seed
```

Or, with the gateway already accessible on port 8090, from the local machine:

```bash
node scripts/seed.js
```

The seed:

- Creates through the public API **4 users, 6 products** (one unpublished), **5 sales** (in `PENDING`, `RESERVED`, `COMPLETED`, `REJECTED` and `CANCELLED` states) and **2 ratings**.
- It is **idempotent**: you can run it again (or recover from a partial run) without duplicating data.
- It is **separate from the Postman collection**: it uses its own emails, phone numbers, titles and categories, so it does not affect the [backend tests](#backend-tests). It only runs with `--profile seed run --rm seed` (or `node scripts/seed.js`): a normal `docker compose up` never launches it.

Credentials of the seed users:

| Email | Password |
| --- | --- |
| `lucia.serrano@segundum.demo` | `lucia.demo123` |
| `pedro.manso@segundum.demo` | `pedro.demo123` |
| `nerea.canizares@segundum.demo` | `nerea.demo123` |
| `andres.bou@segundum.demo` | `andres.demo123` |

### Stopping the system

To stop the containers (works the same with or without profiles):

```bash
docker compose down
```

Add `-v` if you also want to delete the data volumes (`mysql_data`, `mongodb_data`, `rabbitmq_data`). If the web application runs locally, stop it separately (`Ctrl+C` in the `npm start` or `npm run dev` terminal).

## Web access

| Resource | URL | Availability |
| --- | --- | --- |
| Web application | http://localhost:3000 | Production / Development |
| Swagger UI for `api-gateway` | http://localhost:8090/api/swagger-ui | Development |
| Swagger UI for `user-service` | http://localhost:8080/api/swagger-ui | Development |
| Swagger UI for `product-service` | http://localhost:8081/api/swagger-ui | Development |
| Swagger UI for `sale-service` | http://localhost:8082/api/swagger-ui | Development |
| Swagger UI for `rating-service` | http://localhost:8083/api/swagger-ui | Development |
| phpMyAdmin | http://localhost:8089 | Development |
| Mongo Express | http://localhost:8088 | Development |
| RabbitMQ panel | http://localhost:15672 | Development |

In production mode, the only entry point to the backend is the gateway: the API is available at http://localhost:8090/api. In development mode, on the other hand, the microservices are only published on `127.0.0.1`, so they are not accessible from other machines on the network. The web application is available in every start-up mode, whether in Docker (the `web` profile) or locally with Node.js (see [Start-up instructions](#start-up-instructions)).

## Tests

### Unit tests

**Requirements:**

- **Java 11 or higher** (`user-service`, `product-service`, `sale-service`, `api-gateway`): check with `java --version`
- **Maven 3.8 or higher** (`user-service`, `product-service`, `sale-service`, `api-gateway`): check with `mvn --version`
- **.NET 8 SDK** (`rating-service`): check with `dotnet --version`

Run each command from the directory of the respective microservice:

| Microservice | Directory | Command |
| --- | --- | --- |
| `user-service` | [`apps/user-service`](apps/user-service) | `mvn -B clean package` |
| `product-service` | [`apps/product-service`](apps/product-service) | `mvn -B clean package` |
| `sale-service` | [`apps/sale-service`](apps/sale-service) | `mvn -B clean package` |
| `api-gateway` | [`apps/api-gateway`](apps/api-gateway) | `mvn -B clean package` |
| `rating-service` | [`apps/rating-service`](apps/rating-service) | `dotnet test RatingService.sln` |

### Backend tests

**Requirements:**

- **Postman**, to import the collection and run it with the Collection Runner.

> [!NOTE]
> The backend must already be running (see [Start-up instructions](#start-up-instructions)).

1. Import the [collection](postman/collections/SegundUM.postman_collection.json) and the [environment](postman/environments/SegundUM.postman_environment.json) into Postman.
2. Select the imported environment.
3. Run the tests of the imported collection with the Collection Runner in the following order: `users` → `products` → `sales` → `ratings`.

## Documentation

- [Backend](docs/01-backend.md): platforms and frameworks, microservices, design and architecture principles, communication between microservices, API Gateway, OpenAPI and JWT.
- [Data](docs/02-data.md): entities and relationships, access patterns, conceptual schema and choice of data architecture.
- [Web application](docs/03-web.md): MVC architecture, HTML, CSS and Bootstrap, responsive layout, React account panel and Handlebars templates.
- [Tests](docs/04-tests.md): testing strategy, unit tests and backend tests.
- [Continuous integration and deployment](docs/05-ci-deployment.md): CI pipeline and deployment configuration.

## Academic context

- **Subjects:** Web Application Development, Software Architecture
- **Degree:** BSc in Computer Engineering
- **University:** University of Murcia
- **Year:** 2025-2026

## Authors

- **Ibrahim Cherif Barry** - [ibracb](https://github.com/ibracb)
