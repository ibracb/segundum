# Backend

This document describes which platforms and frameworks the SegundUM backend is built with, the design and architecture principles applied, how the microservices communicate, how the API Gateway is integrated, and how OpenAPI documentation and JWT authentication work.

## Platforms and frameworks

The SegundUM backend follows a **polyglot architecture**: most microservices (`user-service`, `product-service`, `sale-service`, `api-gateway`) are in Java, except `rating-service` in .NET, demonstrating that microservices can mix platforms and still communicate over REST and an event bus.

| Microservice | Platform | Framework and/or technology | Port |
| --- | --- | --- | --- |
| `api-gateway` | Java 11 | Spring Boot 2.2.10.RELEASE + Netflix Zuul | 8090 |
| `user-service` | Java 11 | JAX-RS (Jersey 2.41) on Jetty (WAR) | 8080 |
| `product-service` | Java 11 | Spring Boot 2.6.1 | 8081 |
| `sale-service` | Java 11 | Spring Boot 2.6.1 | 8082 |
| `rating-service` | .NET 8.0 | ASP.NET Core | 8083 |

Cross-cutting technologies:

- **Persistence:** MySQL 8 and MongoDB 8.
- **Messaging:** RabbitMQ 3.13.
- **Security:** JWT (HS256) and BCrypt password hashing.
- **Internal HTTP clients:** Retrofit (Java) and Refit (.NET).
- **API documentation:** OpenAPI with Swagger UI.
- **Deployment:** Docker Compose (built from source code).

## Microservices

The system is broken down into five microservices, each one the owner of what it persists. The **API Gateway** is the only entry point: all external traffic goes through it.

```mermaid
flowchart LR
    subgraph External
        C[HTTP Client]
    end

    subgraph "Microservices"
        G["api-gateway<br/>Spring Boot 2.2 + Zuul · :8090"]
        U["user-service<br/>JAX-RS/Jersey + Jetty · :8080"]
        P["product-service<br/>Spring Boot 2.6 · :8081"]
        S["sale-service<br/>Spring Boot 2.6 · :8082"]
        R["rating-service<br/>.NET 8 · :8083"]
    end

    subgraph "Infrastructure"
        MU[(MySQL<br/>users)]

        subgraph DBP [" "]
            direction TB
            MP[(MySQL<br/>products)]
            MO[(MongoDB<br/>products)]
            MP --> |projection| MO
        end

        subgraph DBS [" "]
            direction TB
            MS[(MySQL<br/>sales)]
            SO[(MongoDB<br/>sales)]
            MS --> |projection| SO
        end

        RO[(MongoDB<br/>ratings)]
        Q[(RabbitMQ 3.13<br/>exchange topic bus)]
    end

    C -.->|JWT| G
    G -.->|REST| U
    G -.-> P
    G -.-> S
    G -.-> R

    U --> MU
    P --> DBP
    S --> DBS
    R --> RO

    U <--> Q
    P <--> Q
    S <--> Q
    R <--> Q

    S -.->|REST| U
    S -.->|REST| P
    R -.->|REST| S
    
    style DBP fill:none,stroke:none
    style DBS fill:none,stroke:none
```
> [!NOTE]
> No microservice accesses another's databases directly. Shared information arrives through the event bus or via REST calls.

| Microservice | Responsibility |
| --- | --- |
| `api-gateway` | Request routing, JWT issuing and clearing (login/logout) and authorisation |
| `user-service` | Registration, authentication, profiles, roles (`USER` / `ADMINISTRATOR`), statistics and ratings received |
| `product-service` | Catalogue: categories (loaded from XML at start-up), products with their lifecycle, paginated search, views, monthly history and seller replica |
| `sale-service` | Lifecycle of sales (state machine) and lookup of the parties involved |
| `rating-service` | Ratings between the parties of a completed sale |

## Design and architecture principles

SegundUM applies several design and architecture principles, each one in the microservices where it adds value:

| Principle | `user-service` | `product-service` | `sale-service` | `rating-service` | `api-gateway` |
| --- | :-: | :-: | :-: | :-: | :-: |
| Domain-Driven Design (tactical) | Yes | Yes | Yes | No | No |
| Hexagonal architecture | Yes | Yes | Yes | Yes | Yes |
| Clean architecture | Yes | Yes | Yes | No | Yes |
| CQRS | No | Yes | Yes | No | No |
| Event sourcing | No | No | Yes | No | No |


### Domain-Driven Design

The DDD approach models the domain with a language close to the business and tackles it on two fronts: **strategic design**, which delimits where each model lives, and **tactical design**, which enriches each model from within.

#### Strategic design

**Bounded contexts.** The system consists of 4 contexts, each one in its own microservice and the exclusive owner of its model and its data:

| Context | Microservice | Model it owns | Boundary |
| --- | --- | --- | --- |
| **Users** | `user-service` | Credentials, profiles, roles, statuses and statistics | Knows nothing about products or sales |
| **Products** | `product-service` | Products, categories, sellers and pickup locations | Has no users: only the seller replica. Has no sales |
| **Sales** | `sale-service` | Sales between purchaser and seller and their lifecycle | Has no users or products: it freezes the data it needs (title, price, seller name) |
| **Ratings** | `rating-service` | Ratings between the parties of a completed sale | Has no sales: only their identifier and their parties |

No context queries another's data (each one has its own databases). What is needed from the upstream context is not referenced, it is **copied into the local model**, so that a context never depends on the availability of another at runtime.

**Ubiquitous language.** Each context speaks its own language, and the business terms match those in the code, the API and the system states. Each glossary first lists the actions the context allows and then the terms it names. Some terms repeat across contexts with a different meaning (*seller, purchaser, sale, product*) and in each table they appear with the sense of that context.

**Users context**

| Term | Meaning |
| --- | --- |
| *register* | Sign up with email, password and personal data |
| *authenticate* | Validate email and password to use the system |
| *deactivate* | The account becomes inactive and can no longer be used |
| **seller** | The role under which their sales statistics accumulate |
| **purchaser** | The role under which their purchase statistics accumulate |

**Products context**

| Term | Meaning |
| --- | --- |
| *put up for sale* | Put a draft up for sale (`FOR_SALE`) |
| *take down* | Remove a published product from sale. It goes back to draft |
| *discard* | Discard a draft that will not be published (`DELETED`) |
| *delete* | Permanently remove a product on sale (`DELETED`) |
| **draft** | A created product that is not yet for sale (`DRAFT`) |
| **seller** | Replica of the user who publishes products in the catalogue |
| **sale** | The marketing status of the product itself (`DRAFT`, `FOR_SALE`…) |
| **product** | The full entity (title, price, category, seller, pickup location) |

**Sales context**

| Term | Meaning |
| --- | --- |
| *propose a sale* | The purchaser proposes that the seller sells them their product. The sale becomes pending (`PENDING`) |
| *reserve* | The seller accepts the proposal (`RESERVED`) |
| *reject* | The seller does not accept the proposal (`REJECTED`) |
| *complete* | The sale closes after delivery (`COMPLETED`) |
| *cancel* | Either party ends a reserved sale |
| **sale** | The agreement between purchaser and seller and its lifecycle |
| **order** | The lifecycle state of a sale, exposed by the `Sale` aggregate as `orderStatus` (`PENDING` / `RESERVED` / `REJECTED` / `CANCELLED` / `COMPLETED`). It is not an entity separate from the sale |
| **purchaser** | The party acquiring the product |
| **seller** | The party selling in that particular sale (their data is frozen in the sale) |
| **product** | Only its identifier and the data the sale freezes |

**Ratings context**

| Term | Meaning |
| --- | --- |
| *rate the seller* | Score the seller of a completed sale |
| *rate the purchaser* | Score the purchaser of a completed sale |

#### Tactical design

The domain layer applies the DDD tactical arsenal: **value objects** with their own validation, **entities and aggregates** with invariants, **factories** that guarantee valid objects, **domain events** and expressive **domain exceptions**.

**Applied in:** `user-service`, `product-service` and `sale-service`.

- **`user-service`** (Users context): the value objects (email, first name, last name, password, phone and dates) self-validate when created: an email without a valid format or a password that is too short cannot come to exist. The user is an entity with its role (`USER` / `ADMINISTRATOR`) and its status (active or inactive), with internal checks so that no operation applies to a deactivated user. The user factory is the only way of creation, both in registration and in reconstruction. Every relevant change (registration, update and deactivation) has its domain event, which **the use case composes from the aggregate's already-mutated state and publishes after persisting it**. Business errors are expressed with self-explanatory domain exceptions ("the password is too short", "the email is already registered").
- **`product-service`** (Products context): value objects for price, title, description, identifiers and dates. Product, category, seller and pickup location entities, each one with its own factory. The product has its state machine (draft, for sale, reserved, sold, deleted) protected by invariants that prevent illegal transitions (only a draft can be put up for sale, and only a product on sale can be reserved). Its lifecycle is reflected in domain events that **the use cases build after the aggregate's state mutation and publish after persisting**. Errors such as "the price cannot be negative" are signalled with domain exceptions. One exception is that the `CategoryCreated` event is published from an infrastructure adapter (the XML category hierarchy loader) rather than from a use case.
- **`sale-service`** (Sales context): the sale aggregate brings together the two parties (purchaser and seller), the product and the state machine (proposed, reserved, rejected, cancelled, completed), with invariants such as "only a pending sale can be reserved", "the purchaser cannot be their own seller" or "only a completed sale can be rated". Its factory has two paths: the creation of a new sale and the reconstruction from its event history (the basis of event sourcing, below). **The aggregate itself records each transition as an event** (`apply()`/`when()` accumulates the pending event in `uncommittedEvents`, and the use case drains that list to save it to the event store and publish it on the bus), as event sourcing requires, and the breached rules are expressed with domain exceptions.

Cross-cutting ideas: the domain self-validates with its own exceptions (not with framework errors) and the factories are the only door to object creation.

> **Note on domain event management.** The way an event is born differs between services deliberately, because it answers to each one's persistence pattern, not to a piece of technical debt:
>
> - In `sale-service`, events are the source of truth, so **the `Sale` aggregate manages its own events**: each operation applies the event to its state and leaves it pending. The use case only drains it to persist it to the event store and publish it.
> - In `user-service` and `product-service`, the aggregates persist their state (JPA) and **do not manage events**: events are facts that have already occurred, which the use case composes from the aggregate's state and publishes after saving.
>
> In all three services, the domain decides **which transitions are valid** (its invariants). What varies is **who materialises that fact as an event**: the aggregate in `sale-service`, the use case in `user-service` and `product-service`.


### Hexagonal architecture

Hexagonal architecture (ports and adapters) defines the core of the application through interfaces called **ports**: the **inbound** ones, through which requests arrive, and the **outbound** ones, through which the core reaches the outside. The **adapters** are the concrete implementations of each port. They live on the edge and contain the technology, so that the technology can be swapped without touching the core.

**Applied in:** `user-service`, `product-service`, `sale-service`, `rating-service` and `api-gateway` (thin version: a single use case with its outbound port and adapter).

Inbound side:

| Core need (inbound port) | Inbound adapter | Technology | Microservices |
| --- | --- | --- | --- |
| Receive HTTP requests | REST controller (HTTP entry points in .NET) | JAX-RS (Jersey), Spring MVC, .NET Minimal APIs | `user-service`, `product-service`, `sale-service`, `rating-service`, `api-gateway` |
| Receive events from the bus | Queue consumer | RabbitMQ | `user-service`, `product-service` |
| Test the use cases | The unit test itself | JUnit 5, xUnit | `user-service`, `product-service`, `sale-service`, `rating-service`, `api-gateway` |


Outbound side:

| Core need (outbound port) | Adapter | Technology | Microservices |
| --- | --- | --- | --- |
| Store data through write models | Write repository | MySQL in `user-service`, `product-service` and `sale-service`. MongoDB in `rating-service` | `user-service`, `product-service`, `sale-service`, `rating-service` |
| Query the read models | Query repositories | MySQL in `user-service`. MongoDB in `product-service`, `sale-service` and `rating-service` | `user-service`, `product-service`, `sale-service`, `rating-service` |
| Publish domain events | Event bus adapter | RabbitMQ | `user-service`, `product-service`, `sale-service`, `rating-service` |
| Query other services | Internal HTTP client | REST (Retrofit in Java, Refit in .NET) | `sale-service`, `rating-service`, `api-gateway` |
| Validate passwords | Salted hash | BCrypt | `user-service` |
| Load the category hierarchy | XML tree reader | XML | `product-service` |
| Store and retrieve sale events | Event store | MySQL | `sale-service` |

### Clean architecture

Clean architecture organises the code into concentric layers: business rules live inside and technical decisions outside, so that **the inside never depends on the outside, but the other way round**. This foundation is known as the **Dependency Rule**: each layer's dependencies can only point inwards.

**Applied in:** `user-service`, `product-service`, `sale-service` and `api-gateway`.

The three services with a domain layer are organised into three layers:

- **Domain**: the models and business rules along with their validations and their own exceptions. This layer uses no framework at all: it depends only on the language's standard library.
- **Application**: the orchestration of each operation of the system, defined independently of any concrete technology.
- **Infrastructure**: the technical details that connect with the inner layers through interfaces.

### CQRS

CQRS (*Command Query Responsibility Segregation*) separates at the use case level the **write operations** (commands, which apply the business rules and save transactionally) from the **read operations** (queries, optimised to return data ready for the API). In SegundUM, commands run against the write model and, once confirmed, the generated events asynchronously feed the read model, which is the one that answers the queries.

**Applied in:** `product-service` and `sale-service`.

- In `product-service`, writes to categories, sellers and products are made in MySQL and, after the transition is confirmed, the projections that update the read models run asynchronously.
- In `sale-service`, the write side does not store current state, but the sale events. The queries are resolved against the read model.

### Event Sourcing

The Event Sourcing technique consists of storing the state of an aggregate not as a row with its current value, but as an **immutable sequence of domain events**: the facts that occurred are persisted, and the aggregate is reconstructed by replaying its history. Each command is validated against that derived state. If the operation is valid, a new event is generated and added to the history.

**Applied in:** `sale-service`.

In `sale-service`, the sale aggregate manages its own events (see the note in *Tactical design*). Some characteristics reflected are the following:

- **There is no table with the current state of the sales**, nor a sales repository: the write database in the sales microservice only contains the event history.
- **Every operation on a sale** (reserve, complete, reject, cancel) starts by retrieving the history and reconstructing the state. Only then does it validate the invariants and record the corresponding event.
- **Even some business queries** are answered by reconstructing the sale from its events (for example, to know whether an open proposal already exists).
- **MongoDB is read-only**: no write of the aggregate goes through the sales collection.

#### Trade-offs of the current implementation

The current implementation prioritises simplicity over robustness, and from that conscious decision four known limitations derive, each one with its respective operational problem and possible future mitigation:

| Limitation | Operational problem | Future mitigation |
| --- | --- | --- |
| **No *snapshots*** | Every operation reconstructs the whole aggregate by replaying its entire history, so the cost grows with the number of accumulated events. The impact is bounded in this domain, given that each sale accumulates no more than a few events over its lifecycle, but a long-history aggregate (or a high volume of reconstructions) would notice the cost. | Periodically store a *snapshot* of the state and reconstruct only from the latest one, instead of from the first event. |
| **No concurrency control** | Two simultaneous commands on the same sale can reconstruct the same state, validate it and append their events on top without anything detecting it. The history would end up with two transitions leaving the same state (for example, a sale "reserved" and "rejected" at once), which the state machine forbids, and the projections would reflect an impossible state. | Optimistic concurrency control: add a version column to the event store and check it on insert. If another event already slipped in, reject the operation and reconstruct over the updated history. |
| **Ordering by *timestamp*, not by sequence** | Events are retrieved ordered by their *timestamp* rather than by an immutable per-aggregate sequence number. With two concurrent events of the same aggregate at nearly identical instants, the reconstruction order is not guaranteed. | Assign a correlated sequence number per aggregate on insert and order by it, instead of by the timestamp. |
| **Unversioned event schemas** | The type stored in each row is the Java class name of the event and the payload is a map with the keys hand-fixed in the mapper, with no version field or *upcasters*. Renaming an event class or changing or removing a payload key breaks the reconstruction of old sales (a missing key becomes a null value that triggers domain exceptions when reconstituting), and there are no migrations that rewrite the history: the database schema is in fact tied to the domain class names. | Version each event type and translate old payloads to the current format on load (*upcasters*). At a minimum, keep aliases of the old types and allow only additive evolution (new optional keys with a default value). |

## Communication

The microservices can communicate with each other in two ways: **synchronously** over REST, when they need an immediate response, and **asynchronously** over the event bus, to broadcast facts without coupling sender and receivers.

### Synchronous (REST)

REST calls take place inside the container network and are of two kinds: those the gateway itself makes to serve the login, and those the services make to each other to enrich their responses without leaving the network.

- **`api-gateway`** uses **Retrofit** to validate the login credentials against `user-service` (`POST /api/users/authenticate`). The JWT is then built from the returned user.
- **`sale-service`** uses **Retrofit** to read a user's name (`GET /api/users/{id}/name`) and a product's basic information (`GET /api/products/{id}/basic-info`).
- **`rating-service`** uses **Refit** to read the parties of a sale (`GET /api/sales/{id}/parties`), from which it obtains purchaser and seller.

That is why those internal endpoints are **blocked externally** at the gateway: they cannot be invoked from outside.

### Asynchronous (RabbitMQ)

All services publish domain events to a **`topic` exchange called `bus`**, with routing keys of the form `bus.<service>.<EventName>`, where the service segment is in the **plural** (`users`, `products`, `sales`, `ratings`). Two queues consume those events:

| Queue | Consuming service | Binding keys | Events it receives |
| --- | --- | --- | --- |
| `users` | `user-service` | `bus.sales.#`, `bus.ratings.#` | All sale and rating events |
| `products` | `product-service` | `bus.users.#`, `bus.sales.#` | All user and sale events |

`sale-service` and `rating-service` only publish: they declare no queues of their own.

#### Published by user-service (`bus.users.*`)

| Routing key | Receiver | Effect |
| --- | --- | --- |
| `bus.users.UserRegistered` | `product-service` | Creates the seller replica in MongoDB |
| `bus.users.UserUpdated` | `product-service` | Updates the seller replica |
| `bus.users.UserDeactivated` | `product-service` | Deactivates the seller replica |

#### Published by product-service (`bus.products.*`)

Events published on the bus:

- `bus.products.ProductCreated`
- `bus.products.ProductUpdated`
- `bus.products.ProductPutOnSale`
- `bus.products.ProductTakenDown`
- `bus.products.ProductReserved`
- `bus.products.ProductSold`
- `bus.products.ProductReservationCancelled`
- `bus.products.ProductRemoved`
- `bus.products.ProductDiscarded`
- `bus.products.ProductViewsIncremented`
- `bus.products.PickupLocationAssigned`

> Currently no queue is bound to `bus.products.#`: these events are published on the bus in case consumers are added in the future.

#### Published by sale-service (`bus.sales.*`)

| Routing key | Receiver | Effect |
| --- | --- | --- |
| `bus.sales.SaleProposed` | - | Reaches both queues, no specific handling today |
| `bus.sales.SaleReserved` | `product-service` | The product moves from `FOR_SALE` to `RESERVED` |
| `bus.sales.SaleCompleted` | `product-service` | The product moves to `SOLD` |
| `bus.sales.SaleCompleted` | `user-service` | Increments the user's purchase/sale counters |
| `bus.sales.SaleRejected` | - | Reaches both queues, no specific handling today |
| `bus.sales.SaleCancelledByPurchaser` | `product-service` | The product goes back from `RESERVED` to `FOR_SALE` |
| `bus.sales.SaleCancelledBySeller` | `product-service` | The product goes back from `RESERVED` to `FOR_SALE` |

#### Published by rating-service (`bus.ratings.*`)

| Routing key | Receiver | Effect |
| --- | --- | --- |
| `bus.ratings.RatingCreated` | `user-service` | Records the rating (rating counter as purchaser/seller and the user's average) |

#### Accepted trade-offs

Events are published as soon as the use case composes them, without waiting for confirmation from any receiver, and there is no coordination between services beyond the bus itself. Three known limitations derive from that:

| Limitation | Operational problem | Future mitigation |
| --- | --- | --- |
| **No *outbox*** | Storing the state and notifying the rest of the system are two operations over two distinct systems, and neither can confirm the other. If the bus accepts the notification and the save then fails, the rest of the system reacts to an event that never actually happened. If instead the save succeeds and the notification does not go through, the rest never finds out, and moreover nobody notices because the operation returns success. Which risk predominates depends on the order followed: in some cases the notification goes out before the state is secured and reacting to non-existent events predominates, and in others the state is secured first and the notification is then attempted without checking whether it succeeded and losing a real event predominates. There is also no common reaction to a down bus: in some cases the operation aborts entirely, and in others it is taken as good and only the log records it. | Save the notification inside the same transaction as the state, in a table that another process sends once the transaction is confirmed (the *outbox*). That way the two effects are joined: either both are saved or neither is, and the sending, although it may be delayed, can neither be lost nor invented. The most costly part of this design is already done, because the sale's event log is written inside that same transaction, so only the mark of what has already been sent and the process that keeps sending it would be missing. |
| **No *saga*** | Operations that cross from one service to another are launched without waiting for anything: whoever sends the notification still does not check whether the other side could apply it, and since it also listens to nothing, it has no way of finding out about a failure. If the receiver cannot apply the notification, it simply discards it leaving a trace in the log, so the message is lost without anyone reacting. The result is that the system is left permanently out of sync with a single log line as a trail. For example, a sale can remain reserved while the corresponding product is still available, without either party noticing or anything existing to fix it. There are also no undo notifications: the ones circulating describe normal business steps, not their reverse. The only thing that cushions the problem is that the messages remain stored on the bus, so if the receiver is unavailable they wait. What cannot be fixed is that they are received and discarded. | Coordinate those operations with a *saga*: have an owner of the whole operation that knows its steps and can ask each party to undo what it already did when an intermediate one fails. That owner can issue the orders from one place (orchestration), or the services themselves can notify each other with failure messages and someone listens to them (choreography). |
| **No delivery guarantees** | Nothing guarantees that a message arrives or that it is applied only once. The sender waits for no confirmation that the bus has received it, does not retry on failure, and there is nowhere for messages that nobody can handle to end up, nor the possibility of returning them so they come back. On the other side, the receiver lets no error escape: it always takes the message as received, even when it could not apply it, so once handled it disappears forever and only the log allows knowing that something failed. There is also no protection against duplicates, so any future retry would clash with what has already been applied. Today that goes unnoticed only because messages are never resent. | Turn on the confirmations that the bus has received each message and set up a retry policy with a separate queue where messages that keep failing after exhausting attempts end up (a *DLQ*). Both measures introduce resends, so before anything else each receiver would have to be able to recognise and discard a message it had already processed. |

#### Management panel

In development mode, the RabbitMQ management panel is available at http://localhost:15672 (credentials in `.env`). From there you can see the `bus` exchange, the `users` and `products` queues, their bindings and the number of published and consumed messages.

## API Gateway

The `api-gateway` (Spring Boot + Netflix Zuul) is the **only entry point** of the system. It exposes its API under `/api` on port 8090 and routes internally to each service:

| External route | Service |
| --- | --- |
| `/api/users/**` | `user-service` |
| `/api/products/**` | `product-service` |
| `/api/categories/**` | `product-service` |
| `/api/sellers/**` | `product-service` |
| `/api/sales/**` | `sale-service` |
| `/api/ratings/**` | `rating-service` |

Besides routing, the gateway concentrates the authentication and authorisation policy:

- **Public:** registration (`POST /api/users`), login/logout (`/api/auth/**`), product search, product detail, view increment, monthly history, a seller's products on sale, categories and Swagger (development only).
- **Blocked:** the internal endpoints (`POST /api/users/authenticate`, `GET /api/users/{id}/name`, `GET /api/products/{id}/basic-info` and `GET /api/sales/{id}/parties`). They cannot be invoked from outside. Real authentication is done with `POST /api/auth/login` and the rest of the internal calls between services happen inside the container network.
- **Rest:** require an authenticated JWT (e.g. creating products requires the `USER` role and the `sellerId` to match the authenticated user).

## OpenAPI

All services expose their **OpenAPI** specification with **Swagger UI** at `/api/swagger-ui` when they start in development mode. This allows the whole API to be explored and tested interactively without external tools.

## JWT

Authentication is based on **JSON Web Tokens** signed with the **HS256** algorithm:

- **Issuance:** `POST /api/auth/login` at the gateway validates email and password (validation via `user-service`) and returns a token signed with the shared secret `JWT_SECRET` (1-hour expiry), both in the response body (`{"token": ..., "userId": ..., "fullName": ..., "roles": [...]}`) and in an `httpOnly` `access_token` cookie. `POST /api/auth/logout` clears the cookie.
- **Transport:** clients send the token in the `Authorization: Bearer <token>` header or in the `access_token` cookie. Both forms are accepted by every service.
- **Validation:** the gateway validates the token and forwards it. Each service validates it again with the same shared secret, so no service blindly trusts the gateway.
- **Roles:** `USER` and `ADMINISTRATOR`, plus the user's status (`ACTIVE` / `INACTIVE`). Each endpoint defines what it requires.
