package com.example.controller;

import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.not;
import static org.hamcrest.Matchers.startsWith;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.LocalDate;

import org.json.JSONArray;
import org.json.JSONObject;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.context.WebApplicationContext;

import com.example.enums.BookingStatus;
import com.example.enums.Role;
import com.example.model.Admin;
import com.example.model.Booking;
import com.example.model.User;
import com.example.repository.AdminRepository;
import com.example.repository.BookingRepository;
import com.example.repository.UserRepository;
import com.example.security.JwtService;

@SpringBootTest
@Transactional
class FullStackRoleWorkflowIntegrationTest {

    @Autowired private WebApplicationContext context;
    @Autowired private UserRepository userRepository;
    @Autowired private AdminRepository adminRepository;
    @Autowired private BookingRepository bookingRepository;
    @Autowired private PasswordEncoder passwordEncoder;
    @Autowired private JwtService jwtService;

    private MockMvc mockMvc;

    private User traveler;
    private String travelerToken;
    private String contributorToken;
    private String adminToken;

    @BeforeEach
    void setUp() {
        mockMvc = MockMvcBuilders.webAppContextSetup(context)
                .apply(springSecurity())
                .build();

        traveler = new User();
        traveler.setName("Workflow Traveler");
        traveler.setEmail("workflow.traveler@gmail.com");
        traveler.setMobile("9444444441");
        traveler.setGender("Male");
        traveler.setAddress("Pune");
        traveler.setPassword(passwordEncoder.encode("Secret123"));
        traveler.setRole(Role.ROLE_USER);
        traveler.setActive(true);
        traveler = userRepository.save(traveler);
        travelerToken = jwtService.generateToken(traveler.getUserId(), traveler.getEmail(), "ROLE_USER");

        User contributor = new User();
        contributor.setName("Workflow Contributor");
        contributor.setEmail("workflow.contributor@gmail.com");
        contributor.setMobile("9444444442");
        contributor.setGender("Female");
        contributor.setAddress("Kochi");
        contributor.setPassword(passwordEncoder.encode("Secret123"));
        contributor.setRole(Role.ROLE_CONTRIBUTOR);
        contributor.setActive(true);
        contributor = userRepository.save(contributor);
        contributorToken = jwtService.generateToken(contributor.getUserId(), contributor.getEmail(), "ROLE_CONTRIBUTOR");

        Admin admin = new Admin();
        admin.setEmail("workflow.admin@travelai.com");
        admin.setPassword(passwordEncoder.encode("AdminSecret123"));
        admin.setRole("ROLE_ADMIN");
        admin = adminRepository.save(admin);
        adminToken = jwtService.generateToken(admin.getAdminId(), admin.getEmail(), "ROLE_ADMIN");
    }

    @Test
    void contributorSubmissionAdminApprovalAndTravelerBookingReviewLifecycle() throws Exception {
        // 1. Contributor submits a new destination (must start PENDING and hidden publicly)
        MvcResult createDest = mockMvc.perform(post("/destinations")
                        .header("Authorization", "Bearer " + contributorToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "name": "CoorgFlow Hills",
                                  "description": "Lush coffee hills and scenic mist viewpoints in Karnataka.",
                                  "country": "India",
                                  "state": "Karnataka",
                                  "city": "Madikeri",
                                  "category": "Mountains",
                                  "season": "Winter",
                                  "budget": 11000,
                                  "typicalDurationDays": 3,
                                  "latitude": 12.4244,
                                  "longitude": 75.7382
                                }
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.approvalStatus").value("PENDING"))
                .andReturn();

        int destId = new JSONObject(createDest.getResponse().getContentAsString()).getInt("destinationId");

        // Hidden from public listing until approved
        mockMvc.perform(get("/destinations"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[*].name", not(hasItem("CoorgFlow Hills"))));

        // Contributor cannot approve their own submission
        mockMvc.perform(put("/admin/destinations/" + destId + "/approve")
                        .header("Authorization", "Bearer " + contributorToken))
                .andExpect(status().isForbidden());

        // Admin approves destination
        mockMvc.perform(get("/admin/destinations/pending")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[*].name", hasItem("CoorgFlow Hills")));

        mockMvc.perform(put("/admin/destinations/" + destId + "/approve")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.approvalStatus").value("APPROVED"));

        // 2. Contributor creates travel package with itinerary & departure
        String depDate = LocalDate.now().plusDays(30).toString();
        MvcResult createPkg = mockMvc.perform(post("/packages")
                        .header("Authorization", "Bearer " + contributorToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "destinationId": %d,
                                  "name": "CoorgFlow Coffee Retreat",
                                  "description": "Guided estate tour and hilltrekking package.",
                                  "pricePerPerson": 8000,
                                  "days": 3,
                                  "nights": 2,
                                  "maxTravelers": 5,
                                  "accommodationDetails": "3-star hillside homestay",
                                  "includedServices": "Breakfast, Local transport",
                                  "excludedServices": "Flights",
                                  "cancellationPolicy": "Free cancellation 7 days before departure",
                                  "itineraries": [
                                    { "dayNumber": 1, "title": "Arrival & Estate Walk", "description": "Check-in and sunset tour." }
                                  ],
                                  "departures": [
                                    { "departureDate": "%s", "totalCapacity": 4, "active": true }
                                  ]
                                }
                                """.formatted(destId, depDate)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.approvalStatus").value("PENDING"))
                .andReturn();

        JSONObject pkgJson = new JSONObject(createPkg.getResponse().getContentAsString());
        int pkgId = pkgJson.getInt("packageId");
        JSONArray deps = pkgJson.getJSONArray("departures");
        int depId = deps.getJSONObject(0).getInt("departureId");

        // Admin approves package
        mockMvc.perform(put("/admin/packages/" + pkgId + "/approve")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.approvalStatus").value("APPROVED"));

        // Visible publicly
        mockMvc.perform(get("/destinations"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[*].name", hasItem("CoorgFlow Hills")));
        mockMvc.perform(get("/packages"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[*].name", hasItem("CoorgFlow Coffee Retreat")));

        // 3. Traveler wishlist add, list, remove flow
        mockMvc.perform(post("/favorites/add/" + destId)
                        .header("Authorization", "Bearer " + travelerToken))
                .andExpect(status().isOk());
        mockMvc.perform(get("/favorites")
                        .header("Authorization", "Bearer " + travelerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[*].destinationId", hasItem(destId)));

        // 4. Traveler updates profile preferences
        mockMvc.perform(put("/users/updateUser/" + traveler.getUserId())
                        .header("Authorization", "Bearer " + travelerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "name": "Workflow Traveler Updated",
                                  "email": "workflow.traveler@gmail.com",
                                  "mobile": "9444444441",
                                  "gender": "Male",
                                  "address": "Pune, Maharashtra",
                                  "preferredCategory": "Mountains",
                                  "preferredSeason": "Winter",
                                  "preferredBudget": 20000
                                }
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.name").value("Workflow Traveler Updated"))
                .andExpect(jsonPath("$.preferredCategory").value("Mountains"));

        // 5. Traveler creates package booking -> backend computes exact total (2 * 8000 = 16000)
        MvcResult createBooking = mockMvc.perform(post("/bookings")
                        .header("Authorization", "Bearer " + travelerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "destinationId": %d,
                                  "packageId": %d,
                                  "departureId": %d,
                                  "numberOfTravelers": 2,
                                  "contactName": "Workflow Traveler",
                                  "contactEmail": "workflow.traveler@gmail.com",
                                  "contactPhone": "9444444441",
                                  "travelers": [
                                    { "fullName": "Traveler One", "age": 28, "gender": "Male" },
                                    { "fullName": "Traveler Two", "age": 26, "gender": "Female" }
                                  ]
                                }
                                """.formatted(destId, pkgId, depId)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("PENDING_PAYMENT"))
                .andExpect(jsonPath("$.totalAmount").value(16000))
                .andExpect(jsonPath("$.bookingReference").isNotEmpty())
                .andReturn();

        int bookingId = new JSONObject(createBooking.getResponse().getContentAsString()).getInt("bookingId");

        // Overbooking rejected (capacity is 4, 2 already reserved, trying to book 4 more)
        mockMvc.perform(post("/bookings")
                        .header("Authorization", "Bearer " + travelerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "destinationId": %d,
                                  "packageId": %d,
                                  "departureId": %d,
                                  "numberOfTravelers": 4,
                                  "contactName": "Workflow Traveler",
                                  "contactEmail": "workflow.traveler@gmail.com",
                                  "contactPhone": "9444444441"
                                }
                                """.formatted(destId, pkgId, depId)))
                .andExpect(status().isConflict());

        // Simulate verified payment capture state inside test transaction so Admin can complete trip
        Booking persistedBooking = bookingRepository.findById(bookingId).orElseThrow();
        persistedBooking.setStatus(BookingStatus.CONFIRMED);
        bookingRepository.save(persistedBooking);

        mockMvc.perform(put("/admin/bookings/" + bookingId + "/complete")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("COMPLETED"));

        // Traveler submits verified review against completed booking
        mockMvc.perform(post("/reviews/booking/" + bookingId)
                        .header("Authorization", "Bearer " + travelerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"rating\":5,\"comment\":\"Memorable coffee hills trip!\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success").value(true));

        mockMvc.perform(get("/destinations/" + destId + "/reviews"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].comment").value("Memorable coffee hills trip!"));

        // Cleanup wishlist check
        mockMvc.perform(delete("/favorites/remove/" + destId)
                        .header("Authorization", "Bearer " + travelerToken))
                .andExpect(status().isOk());
    }

    @Test
    void contactInquiryPersistsToDatabaseAndAdminCanResolveIt() throws Exception {
        MvcResult submit = mockMvc.perform(post("/contact")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "name": "Aarav Deshmukh",
                                  "email": "aarav.test@gmail.com",
                                  "topic": "Booking & Payment Support",
                                  "message": "Checking departure date options for our upcoming family trip."
                                }
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.success").value(true))
                .andExpect(jsonPath("$.referenceNumber", startsWith("INQ-")))
                .andReturn();

        JSONObject body = new JSONObject(submit.getResponse().getContentAsString());
        int inquiryId = body.getInt("inquiryId");
        String ref = body.getString("referenceNumber");

        // Traveler blocked from Admin inquiries list
        mockMvc.perform(get("/admin/inquiries")
                        .header("Authorization", "Bearer " + travelerToken))
                .andExpect(status().isForbidden());

        // Admin views and resolves inquiry
        mockMvc.perform(get("/admin/inquiries")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[*].referenceNumber", hasItem(ref)));

        MvcResult updated = mockMvc.perform(patch("/admin/inquiries/" + inquiryId + "/status")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\":\"RESOLVED\"}"))
                .andExpect(status().isOk())
                .andReturn();

        assertEquals("RESOLVED", new JSONObject(updated.getResponse().getContentAsString()).getString("status"));
    }
}
