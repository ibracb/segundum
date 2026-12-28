# Tests

This document describes SegundUM's testing strategy: the unit tests of each microservice and the Postman backend tests.

## Testing strategy

It is defined at two levels:

- **Unit tests per microservice**, which verify each one's business logic in isolation (without real databases or bus). They run on every *push* and *pull request* by the continuous integration.
- **Postman backend tests**, which go through the whole system via its real API (through the gateway), end to end: registration, login, catalogue, sales and ratings. They run locally with the Collection Runner.

## Unit tests

### Tools

| Microservice | Framework | Coverage |
| --- | --- | --- |
| `user-service` | JUnit 5 (5.9.3) | JaCoCo |
| `product-service`, `sale-service`, `api-gateway` | JUnit 5 + Mockito (Spring Boot test starter) | JaCoCo |
| `rating-service` | xUnit | coverlet |

### Approach

The tests build on the principles of the hexagonal architecture: **in-memory doubles (fakes)** of the ports (repository, queries, event publication and calls to other microservices) are injected, so that use cases are tested in isolation from the infrastructure. `rating-service` follows the same approach with its ports (event publication, reading of the sale parties and persistence).

### Coverage

The continuous integration generates the coverage report of each microservice (JaCoCo in Java, coverlet in .NET) and uploads it as an artifact of the run.

## Backend tests

The repository includes a Postman collection that automates the **full flow of the application**: user registration, login, product publication and search, sales proposal and lifecycle, and ratings.

- **Collection:** [`postman/collections/SegundUM.postman_collection.json`](../postman/collections/SegundUM.postman_collection.json)
- **Environment:** [`postman/environments/SegundUM.postman_environment.json`](../postman/environments/SegundUM.postman_environment.json) (points at the gateway, `http://localhost:8090`)

### Contents per folder

| Folder | Requests | What it covers |
| --- | --- | --- |
| `users` | 13 | Registration and login (seller, buyer and administrator), profile, name, statistics, ratings, user list and deactivation |
| `products` | 19 | Categories, product creation and editing, pickup location assignment, publication, takedown, discarding, views, search and products by seller |
| `sales` | 14 | Sale proposal, reservation, rejection, cancellation by each party and completion |
| `ratings` | 6 | Rating of the seller and the buyer of a completed sale, and rating lookup |

The run is **sequential by design**: each folder uses the data created by the previous one (for example, sales use the products created in `products`), and the backend must be up and running.

### Why it is not in the continuous integration

None of the workflows run the collection. The full backend would have to be brought up on the GitHub Actions runner (the 5 microservices, MySQL, MongoDB and RabbitMQ: 8 containers) and wait for all of them to respond before running the collection pointed at the gateway. This entails a runtime and maintenance cost far higher than that of the build and the unit tests.

Also, being sequential by design, the collection does not support the per-microservice split that the continuous integration does.

The decision is to leave these tests as end-to-end verification **locally**, before every release, and to reserve the continuous integration for the quick and cheap verification of each microservice individually.

As a consequence, it is assumed that any integration failures are not detected automatically on every change, but only when the collection is run before every release.
