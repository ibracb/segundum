# Data

This document describes the data perspective in SegundUM: which entities and relationships each service persists, which queries the API needs (access patterns), what the conceptual schema is and why each persistence technology was chosen.

## Data perspective

Each service is the owner of its data (*database per service*): it persists what it needs to fulfil its responsibility and does not access other services' databases. Information that a service needs from another arrives through the event bus or via REST calls.

### user-service

**Entities to persist (MySQL):**

- **User**: profile (first name, last name, email, encrypted password, phone, date of birth, registration date), role (`USER` / `ADMINISTRATOR`), status (`ACTIVE` / `INACTIVE`), statistics (purchases and sales made) and information about their reputation (number of ratings received as a buyer and as a seller, with the average in each case).

**Access patterns:**

| Query | Context |
| --- | --- |
| Find user by email (and validate password) | Login |
| Get the user's profile | Profile |
| List all users | Administration |
| Get statistics | Profile |
| Get the ratings received | Profile |
| Update profile / deactivate user | Commands |
| Get a user's full name | Internal (used by `sale-service`) |

### product-service

**Entities to persist (MySQL, write model):**

- **Category**: hierarchy preloaded from XML files at start-up (name and path within the tree).
- **Seller**: replica of the seller users, synchronised with `user-service` events.
- **Product**: title, description, price, condition (`NEW` / `LIKE_NEW` / `FOR_PARTS`), sale status (`DRAFT` / `FOR_SALE` / `RESERVED` / `SOLD` / `DELETED`), pickup location (coordinates and description), views, and its relationships with category and seller.

**Read models (MongoDB):** queryable replicas of products, categories and sellers, fed by projections.

**Access patterns:**

| Query | Context |
| --- | --- |
| Paginated product search with filters (category, description, condition, maximum price) | Public catalogue |
| Full product detail | Public listing |
| Top-level categories and the subcategories of a category | Catalogue navigation |
| A seller's draft products | Seller panel |
| A seller's products on sale | Additional public navigation, and seller panel |
| Monthly product history (by views) | Public statistics |
| Increment the view counter | Public listing |
| Get basic product information | Internal (used by `sale-service`) |

### sale-service

**Entities to persist (MySQL, write model):**

- **Sale event** (event store): each event recorded against a sale is stored as an immutable record with its identifier, the sale it belongs to, the event type, the payload and its timestamp. It is the only content of the write database: there is no table with the current state of the sale.

Conceptually, the sale reconstructed from its history contains: product, seller (identifier and full name), buyer (identifier and full name), price, title, pickup location, date and time, and its order status (`PENDING` / `RESERVED` / `REJECTED` / `CANCELLED` / `COMPLETED`).

**Read models (MongoDB):** published sales, reconstructed for querying.

**Access patterns:**

| Query | Context |
| --- | --- |
| Reconstruct the sale from its event history | Every operation (reserve, complete, reject, cancel) |
| Check whether an open proposal for the product already exists | Sale proposal |
| Paginated search with filters (buyer, seller, status) | Administration |
| Sales of the buyer / of the seller (optional filter by status) | User panels |
| Get the buyer and seller of a sale | Internal (used by `rating-service`) |

### rating-service

**Entities to persist (MongoDB):**

- **Rating**: the sale it originates from, who rates, who is rated, the role of the rated party in that sale (buyer or seller), the score (from 1 to 5) and an optional comment.

**Access patterns:**

| Query | Context |
| --- | --- |
| Record a rating (unique per sale and per rated party) | Client POST |
| Get a rating by its identifier | Ad-hoc lookup |
| Ratings received as a seller / as a buyer | User profile |

## Conceptual schema

Each service models its own data skeleton. There are no physical relationships between the databases of different services (conceptual connections are covered by events and REST calls). The schemas record the concepts that each service models. The MongoDB read models are projected copies of those same concepts and are not represented separately. The only exception is `sale-service`, where the sale does appear projected because, with no state of its own in the event store, the sale only exists as a reconstruction of its history.

### user-service (MySQL)

```mermaid
erDiagram
    USER {
        identifier id PK
        text firstName
        text lastName
        text email
        text password "encrypted"
        date dateOfBirth
        text phone
        date registrationDate
        enumerated role "USER | ADMINISTRATOR"
        enumerated status "ACTIVE | INACTIVE"
        integer purchases
        integer sales
        integer buyerRatings
        integer sellerRatings
        decimal buyerAverage
        decimal sellerAverage
    }
```

### product-service (write MySQL + read MongoDB)

```mermaid
erDiagram
    CATEGORY {
        identifier id PK
        text name
        text path
        identifier parentId FK
    }
    SELLER {
        identifier id PK
        text firstName
        text lastName
        enumerated status
    }
    PRODUCT {
        identifier id PK
        text title
        text description
        decimal price
        enumerated condition "NEW | LIKE_NEW | FOR_PARTS"
        enumerated saleStatus "DRAFT | FOR_SALE | RESERVED | SOLD | DELETED"
        coordinate pickupLat
        coordinate pickupLng
        text pickupDescription
        integer views
        identifier categoryId FK
        identifier sellerId FK
    }
    CATEGORY ||--o{ CATEGORY : "contains"
    CATEGORY ||--o{ PRODUCT : "groups"
    SELLER ||--o{ PRODUCT : "publishes"
```

### sale-service (event MySQL + read MongoDB)

```mermaid
erDiagram
    SALE_EVENT {
        identifier id PK
        identifier saleId
        text type "e.g. SaleReserved"
        JSON payload "event data"
        date timestamp
    }
    SALE_PROJECTION {
        identifier id PK
        identifier productId
        identifier sellerId
        text sellerName
        identifier buyerId
        text buyerName
        decimal price
        text title
        coordinate pickupLat
        coordinate pickupLng
        dateTime date
        enumerated status "PENDING | RESERVED | REJECTED | CANCELLED | COMPLETED"
    }
    SALE_EVENT ||--|| SALE_PROJECTION : "projects"
```

### rating-service (MongoDB)

```mermaid
erDiagram
    RATING {
        identifier id PK
        identifier saleId
        identifier raterId "who rates"
        identifier ratedId
        enumerated ratedRole "buyer | seller"
        integer score "1 to 5"
        text comment "optional"
    }
```

## Choice of data architecture

SegundUM follows the **polyglot persistence** approach: rather than imposing a single database on the whole system, each service chooses the technology that best fits its model. Two engines coexist (relational MySQL and document-based MongoDB) and their use varies per service: `user-service` persists only in MySQL, `rating-service` only in MongoDB, and `product-service` and `sale-service` combine both because, in them, the separation between write model and read model (CQRS) and the storage of events (Event Sourcing) also splits the write engine (MySQL) from the read engine (MongoDB). These decisions have the following consequences for persistence:

- **MySQL for the write models.** Transactional data (users, categories, sellers and products) requires integrity and atomicity: business operations are classic relational transactions (e.g. creating a product with its category and seller), for which MySQL and JPA fit naturally. The sale event store also lives in MySQL, where each event is inserted as one more immutable row.
- **MongoDB for the read models.** Read queries (paginated search with filters, listings by seller or buyer, ratings received) are resolved over denormalised documents ready for the API, with no joins and without burdening the transactional model. MongoDB provides schema flexibility, since the projections do not have to reflect the relational model.
- **Synchronisation through projections.** The read model is kept up to date with projections that run asynchronously after each write is confirmed (in `product-service`) or upon consuming the bus events (in `sale-service`). The seller replica and the user statistics are also event projections: the events published on the bus update the read stores without coupling services.
- **Event store as the source of truth for sales.** In `sale-service` the current state is not stored: the event history is the only source of truth, so the state of any sale at any time can be reconstructed and the read projections can be regenerated from scratch. The current implementation uses neither *snapshots*, nor optimistic concurrency control, nor a versioned event format.
- **A database per service.** Each service chooses and evolves its stores without affecting the others, and no service directly queries another's database (shared information is replicated by events). In the Docker Compose deployment, those logical databases are hosted in a single MySQL container and a single MongoDB container for simplicity.
- **XML as initial load.** The category hierarchy is not entered through the API: it is loaded at `product-service` start-up from XML files.
- **Optional test data.** A normal start-up creates nothing else (the administrator from [db/init-users.sql](../db/init-users.sql) and the XML categories). To have demo data there is the [`scripts/seed.js`](../scripts/seed.js) seed, which runs on demand against the public API (`docker compose --profile seed run --rm seed` or `node scripts/seed.js`): it creates users, products, sales in various states and ratings in an **idempotent** way and with data **completely separate from the Postman collection**, so that backend tests never collide with the seed.
