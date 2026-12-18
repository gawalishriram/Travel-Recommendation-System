# TRAVELAI_ER_DIAGRAM.md

Generated directly from `information_schema.COLUMNS`, `information_schema.KEY_COLUMN_USAGE`, and `information_schema.STATISTICS` on the live MySQL `travel` database (**19 tables**, **26 enforced foreign key constraints**).

```mermaid
erDiagram
    admins {
        int admin_id PK
        varchar email UK "NOT NULL"
        varchar password "NOT NULL"
        varchar role "NOT NULL"
        varchar reset_token
        datetime reset_token_expiry
        int token_version
    }

    users {
        int user_id PK
        varchar name "NOT NULL"
        varchar email UK "NOT NULL"
        varchar mobile UK
        varchar gender
        varchar password
        varchar auth_provider
        varchar google_id UK
        varchar profile_image_url
        varchar address
        enum role "ROLE_ADMIN, ROLE_CONTRIBUTOR, ROLE_USER"
        bit active
        bit two_factor_enabled
        varchar bio
        varchar organization_name
        varchar preferred_category
        varchar preferred_season
        decimal preferred_budget
        varchar preferred_location
        int preferred_duration_days
        datetime created_at "NOT NULL"
        datetime updated_at
        datetime last_login_at
        varchar reset_token
        datetime reset_token_expiry
        int token_version
    }

    password_reset_tokens {
        bigint id PK
        varchar email "NOT NULL, indexed"
        varchar account_type "NOT NULL (USER or ADMIN)"
        varchar token_hash UK "NOT NULL"
        datetime expires_at "NOT NULL"
        bit used "NOT NULL"
        datetime created_at "NOT NULL"
    }

    destinations {
        int destination_id PK
        int created_by_user_id FK "nullable"
        varchar name "NOT NULL"
        text description
        varchar category
        varchar city
        varchar state
        varchar country
        varchar location
        double latitude
        double longitude
        decimal budget
        varchar season
        varchar best_time_to_visit
        int typical_duration_days
        text highlights
        text nearby_attractions
        varchar image_url
        int popularity_score
        double rating
        enum approval_status "APPROVED, PENDING, REJECTED"
        bit active
        int approved_by_admin_id "logical ref -> admins.admin_id"
        datetime approved_at
        varchar rejection_reason
        bit has_pending_update
        text pending_update_json
        datetime created_at
        datetime updated_at
    }

    destination_images {
        int image_id PK
        int destination_id FK "NOT NULL"
        varchar image_url "NOT NULL"
        varchar file_name
        varchar content_type
        bigint file_size
        int display_order "NOT NULL"
        bit is_primary "NOT NULL"
        datetime created_at "NOT NULL"
    }

    travel_packages {
        int package_id PK
        int destination_id FK "NOT NULL"
        int created_by_user_id FK "nullable"
        varchar name "NOT NULL"
        text description "NOT NULL"
        decimal price_per_person "NOT NULL"
        int days "NOT NULL"
        int nights "NOT NULL"
        int max_travelers "NOT NULL"
        text accommodation_details
        text included_services
        text excluded_services
        text cancellation_policy
        enum approval_status "NOT NULL"
        bit active "NOT NULL"
        int approved_by_admin_id "logical ref -> admins.admin_id"
        datetime approved_at
        varchar rejection_reason
        bit has_pending_update "NOT NULL"
        text pending_update_json
        datetime created_at "NOT NULL"
        datetime updated_at
    }

    package_images {
        int image_id PK
        int package_id FK "NOT NULL"
        varchar image_url "NOT NULL"
        varchar file_name
        varchar content_type
        bigint file_size
        int display_order "NOT NULL"
        bit is_primary "NOT NULL"
        datetime created_at "NOT NULL"
    }

    package_itineraries {
        int itinerary_id PK
        int package_id FK "NOT NULL, UK(package_id, day_number)"
        int day_number "NOT NULL"
        varchar title "NOT NULL"
        text description "NOT NULL"
        text activities
        varchar meals_included
        varchar stay_location
    }

    package_departures {
        int departure_id PK
        int package_id FK "NOT NULL, UK(package_id, departure_date)"
        date departure_date "NOT NULL"
        date return_date
        int total_capacity "NOT NULL"
        int available_seats "NOT NULL"
        decimal price_override
        bit active "NOT NULL"
        bigint version
    }

    bookings {
        int booking_id PK
        int user_id FK "NOT NULL"
        int destination_id FK "NOT NULL"
        int package_id FK "nullable"
        int departure_id FK "nullable"
        varchar booking_reference UK
        date travel_date "NOT NULL"
        int number_of_travelers "NOT NULL"
        decimal price_per_person
        decimal total_amount "NOT NULL"
        enum status "NOT NULL"
        datetime booking_date "NOT NULL"
        datetime payment_expires_at
        varchar contact_name
        varchar contact_email
        varchar contact_phone
        varchar special_requests
        datetime cancelled_at
        varchar cancellation_reason
        datetime updated_at
    }

    booking_travelers {
        int traveler_id PK
        int booking_id FK "NOT NULL"
        varchar full_name "NOT NULL"
        int age
        varchar gender
        varchar id_type
        varchar id_number_masked
    }

    payments {
        int payment_id PK
        int booking_id FK "NOT NULL"
        int user_id FK "NOT NULL"
        decimal amount "NOT NULL"
        varchar currency "NOT NULL"
        varchar gateway "NOT NULL"
        enum status "NOT NULL"
        varchar payment_method
        varchar razorpay_order_id UK "NOT NULL"
        varchar razorpay_payment_id UK
        varchar razorpay_signature
        varchar webhook_event_id UK
        varchar failure_reason
        datetime paid_at
        datetime created_at "NOT NULL"
        datetime updated_at
    }

    refunds {
        int refund_id PK
        int booking_id FK "NOT NULL"
        int payment_id FK "NOT NULL"
        decimal amount "NOT NULL"
        enum status "NOT NULL"
        varchar reason
        varchar admin_notes
        int processed_by_admin_id "logical ref -> admins.admin_id"
        varchar razorpay_refund_id
        datetime requested_at "NOT NULL"
        datetime processed_at
    }

    reviews {
        int review_id PK
        int user_id FK "NOT NULL"
        int destination_id FK "NOT NULL"
        int package_id FK "nullable"
        int booking_id FK "nullable, UK"
        int rating "NOT NULL"
        text comment
        datetime created_at "NOT NULL"
        datetime updated_at
    }

    favorites {
        int favorite_id PK
        int user_id FK "NOT NULL, UK(user_id, destination_id)"
        int destination_id FK "NOT NULL"
        datetime created_at "NOT NULL"
    }

    recently_viewed_destinations {
        int view_id PK
        int user_id FK "NOT NULL, UK(user_id, destination_id)"
        int destination_id FK "NOT NULL"
        datetime viewed_at "NOT NULL"
    }

    user_search_history {
        int search_id PK
        int user_id FK "NOT NULL"
        varchar keyword
        varchar category
        varchar season
        decimal max_budget
        int duration_days
        datetime created_at "NOT NULL"
    }

    notifications {
        int notification_id PK
        int user_id FK "nullable"
        enum recipient_role
        enum type "NOT NULL"
        varchar title "NOT NULL"
        text message "NOT NULL"
        varchar reference_type
        int reference_id
        bit is_read "NOT NULL"
        datetime created_at "NOT NULL"
    }

    support_inquiries {
        int inquiry_id PK
        varchar reference_number UK "NOT NULL"
        int user_id "logical ref -> users.user_id"
        varchar name "NOT NULL"
        varchar email "NOT NULL"
        varchar topic "NOT NULL"
        text message "NOT NULL"
        varchar status "NOT NULL"
        datetime created_at
    }

    users |o--o{ destinations : "creates (created_by_user_id)"
    users |o--o{ travel_packages : "creates (created_by_user_id)"
    destinations ||--o{ destination_images : "has"
    destinations ||--o{ travel_packages : "offers"
    travel_packages ||--o{ package_images : "has"
    travel_packages ||--o{ package_itineraries : "includes"
    travel_packages ||--o{ package_departures : "schedules"
    users ||--o{ favorites : "wishlists"
    destinations ||--o{ favorites : "wishlisted_in"
    users ||--o{ recently_viewed_destinations : "views"
    destinations ||--o{ recently_viewed_destinations : "viewed_in"
    users ||--o{ user_search_history : "searches"
    users ||--o{ bookings : "places"
    destinations ||--o{ bookings : "booked_for"
    travel_packages |o--o{ bookings : "booked_package"
    package_departures |o--o{ bookings : "uses_departure"
    bookings ||--o{ booking_travelers : "lists"
    bookings ||--o{ payments : "paid_by"
    users ||--o{ payments : "makes"
    bookings ||--o{ refunds : "refunded_by"
    payments ||--o{ refunds : "refunds"
    users ||--o{ reviews : "writes"
    destinations ||--o{ reviews : "reviewed_in"
    travel_packages |o--o{ reviews : "package_review"
    bookings |o--o| reviews : "verified_review"
    users |o--o{ notifications : "receives"
```
