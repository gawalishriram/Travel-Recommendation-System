# TRAVELAI_QUERY_PERFORMANCE_REPORT.md

## 1. Baseline HTTP API Response Times (Measured Live on `localhost:8080`)
5 sequential requests per endpoint against the running Spring Boot server:
- `GET /destinations`: `avg = 115.83ms`, `max = 333.04ms`
- `GET /destinations/page?page=0&size=12`: `avg = 83.81ms`, `max = 127.56ms`
- `GET /packages`: `avg = 66.29ms`, `max = 71.08ms`
- `GET /packages/page?page=0&size=12`: `avg = 74.56ms`, `max = 109.88ms`
- `GET /reviews/recent`: `avg = 66.44ms`, `max = 77.04ms`
- `GET /auth/google-config`: `avg = 66.44ms`, `max = 75.78ms`

10-way concurrent PowerShell client benchmark against `GET /destinations/page?page=0&size=12`:
- `200 OK` on 10/10 requests (`Errors = 0`), `AvgMs = 813ms`, `MaxMs = 1059ms` (includes PowerShell `Start-Job` client startup overhead).

## 2. Identified Query & ORM Bottlenecks
1. **N+1 Queries in DTO Mappers**:
   - `DestinationServiceImpl.convertToDTO(Destination)` issues 2 extra queries per destination (`destinationImageRepository.findByDestination_DestinationIdOrderByDisplayOrderAscImageIdAsc` + `reviewRepository.countByDestination_DestinationId`) plus lazy-loads `createdBy`. For 100 destinations, this executes 201+ queries.
   - `TravelPackageServiceImpl.toDTO(TravelPackage, boolean)` issues 3 extra queries per package (`imageRepository`, `itineraryRepository`, `departureRepository`) plus lazy-loads `destination` and `createdBy`.
   - `BookingServiceImpl.toDTO(Booking)` issues 3 extra queries per booking (`reviewRepository.existsByBooking_BookingId`, `travelerRepository.findByBooking_BookingId`, `paymentRepository.findByBooking_BookingIdOrderByCreatedAtDesc`) plus lazy-loads `user`, `destination`, `travelPackage`, `departure`.
2. **Unpaginated Endpoints**:
   - `GET /destinations` (`getAllApprovedDestinations`), `GET /packages` (`getAllApprovedPackages`), `getAllDestinationsAdmin()`, `getAllPackagesAdmin()`, `getAllBookingsAdmin()`, `getAllPaymentsAdmin()`, `getAllRefundsAdmin()`, and `SupportInquiryRepository.findAllByOrderByCreatedAtDesc()` return unbounded `List`s.
3. **Eager Fetching**:
   - `Favorite.destination` and `RecentlyViewedDestination.destination` use `FetchType.EAGER`; switching to `FetchType.LAZY` with explicit `JOIN FETCH` where needed avoids unnecessary joins when only IDs are inspected.
4. **Repeated Dashboard Queries**:
   - `AdminDashboardServiceImpl.getDashboardSummary()` executes ~18 individual repository queries sequentially per request. Consolidating aggregate counts into grouped JPQL/native queries and caching short-lived dashboard summaries reduces DB load under multiple admins.
