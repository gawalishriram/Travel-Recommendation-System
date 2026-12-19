package com.example.controller;

import static org.hamcrest.Matchers.hasSize;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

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

import com.example.enums.Role;
import com.example.model.Admin;
import com.example.model.User;
import com.example.repository.AdminRepository;
import com.example.repository.UserRepository;
import com.example.security.JwtService;

@SpringBootTest
@Transactional
class DestinationMediaAndReviewsIntegrationTest {

    @Autowired private WebApplicationContext context;
    @Autowired private UserRepository userRepository;
    @Autowired private AdminRepository adminRepository;
    @Autowired private PasswordEncoder passwordEncoder;
    @Autowired private JwtService jwtService;

    private MockMvc mockMvc;
    private String travelerToken;
    private String traveler2Token;
    private String contributorToken;
    private String adminToken;

    @BeforeEach
    void setUp() {
        mockMvc = MockMvcBuilders.webAppContextSetup(context)
                .apply(springSecurity())
                .build();

        User t1 = new User();
        t1.setName("Review Traveler One");
        t1.setEmail("rev.t1@gmail.com");
        t1.setMobile("9555555551");
        t1.setGender("Male");
        t1.setAddress("Pune");
        t1.setPassword(passwordEncoder.encode("Secret123"));
        t1.setRole(Role.ROLE_USER);
        t1.setActive(true);
        t1 = userRepository.save(t1);
        travelerToken = jwtService.generateToken(t1.getUserId(), t1.getEmail(), "ROLE_USER");

        User t2 = new User();
        t2.setName("Review Traveler Two");
        t2.setEmail("rev.t2@gmail.com");
        t2.setMobile("9555555552");
        t2.setGender("Female");
        t2.setAddress("Mumbai");
        t2.setPassword(passwordEncoder.encode("Secret123"));
        t2.setRole(Role.ROLE_USER);
        t2.setActive(true);
        t2 = userRepository.save(t2);
        traveler2Token = jwtService.generateToken(t2.getUserId(), t2.getEmail(), "ROLE_USER");

        User c = new User();
        c.setName("Media Contributor");
        c.setEmail("media.contrib@gmail.com");
        c.setMobile("9555555553");
        c.setGender("Female");
        c.setAddress("Satara");
        c.setPassword(passwordEncoder.encode("Secret123"));
        c.setRole(Role.ROLE_CONTRIBUTOR);
        c.setActive(true);
        c = userRepository.save(c);
        contributorToken = jwtService.generateToken(c.getUserId(), c.getEmail(), "ROLE_CONTRIBUTOR");

        Admin admin = new Admin();
        admin.setEmail("media.admin@travelai.com");
        admin.setPassword(passwordEncoder.encode("AdminSecret123"));
        admin.setRole("ROLE_ADMIN");
        admin = adminRepository.save(admin);
        adminToken = jwtService.generateToken(admin.getAdminId(), admin.getEmail(), "ROLE_ADMIN");
    }

    @Test
    void contributorCoverImageSelectionRichDetailsAndTravelerReviewLifecycleWorkEndToEnd() throws Exception {
        // 1. Contributor creates destination with 3 images and selects the 2nd image as Main Cover
        MvcResult createRes = mockMvc.perform(post("/destinations")
                        .header("Authorization", "Bearer " + contributorToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "name": "Mahabaleshwar Misty Peaks",
                                  "shortDescription": "Strawberry farms, Venna Lake, and Western Ghats viewpoints.",
                                  "description": "Scenic hill station in Maharashtra famous for valleys, waterfalls, and strawberries.",
                                  "country": "India",
                                  "state": "Maharashtra",
                                  "city": "Mahabaleshwar",
                                  "category": "Mountains",
                                  "season": "Winter",
                                  "bestTimeToVisit": "Oct - May",
                                  "budget": 14000,
                                  "typicalDurationDays": 3,
                                  "latitude": 17.9307,
                                  "longitude": 73.6477,
                                  "highlights": "Arthur's Seat, Elephant's Head Point",
                                  "nearbyAttractions": "Venna Lake, Lingmala Waterfall, Mapro Garden",
                                  "activities": "Boating, horse riding, strawberry picking",
                                  "accommodationInfo": "Hilltop resorts and valley-view homestays",
                                  "travelTips": "Carry light woolens during evenings",
                                  "safetyInfo": "Avoid slippery cliff edges during heavy monsoon fog",
                                  "imageUrls": [
                                    "/uploads/destinations/lake.webp",
                                    "/uploads/destinations/cover-valley.webp",
                                    "/uploads/destinations/waterfall.webp"
                                  ],
                                  "imageUrl": "/uploads/destinations/cover-valley.webp",
                                  "primaryImageUrl": "/uploads/destinations/cover-valley.webp"
                                }
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.approvalStatus").value("PENDING"))
                .andExpect(jsonPath("$.imageUrl").value("/uploads/destinations/cover-valley.webp"))
                .andExpect(jsonPath("$.primaryImageUrl").value("/uploads/destinations/cover-valley.webp"))
                .andExpect(jsonPath("$.images", hasSize(3)))
                .andExpect(jsonPath("$.images[0].isPrimary").value(false))
                .andExpect(jsonPath("$.images[1].isPrimary").value(true))
                .andExpect(jsonPath("$.activities").value("Boating, horse riding, strawberry picking"))
                .andReturn();

        int destId = new JSONObject(createRes.getResponse().getContentAsString()).getInt("destinationId");

        // 2. Admin approves destination -> cover image & rich fields preserved publicly
        mockMvc.perform(put("/admin/destinations/" + destId + "/approve")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.approvalStatus").value("APPROVED"))
                .andExpect(jsonPath("$.imageUrl").value("/uploads/destinations/cover-valley.webp"));

        mockMvc.perform(get("/destinations/" + destId))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.imageUrl").value("/uploads/destinations/cover-valley.webp"))
                .andExpect(jsonPath("$.primaryImageUrl").value("/uploads/destinations/cover-valley.webp"))
                .andExpect(jsonPath("$.safetyInfo").value("Avoid slippery cliff edges during heavy monsoon fog"));

        // 3. Contributor cannot submit traveler reviews (403)
        mockMvc.perform(post("/destinations/" + destId + "/review")
                        .header("Authorization", "Bearer " + contributorToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"rating\":5,\"comment\":\"Self promo\",\"recommended\":true}"))
                .andExpect(status().isForbidden());

        // 4. Authenticated Traveler submits review without needing prior booking -> verifiedVisit=false
        MvcResult revRes = mockMvc.perform(post("/destinations/" + destId + "/review")
                        .header("Authorization", "Bearer " + travelerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "rating": 4,
                                  "recommended": true,
                                  "recommendationReason": "Great family weekend getaway with cool weather.",
                                  "comment": "Clean viewpoints, great strawberries, and reasonable hotel rates.",
                                  "aspectNotes": "{\\"naturalBeauty\\":\\"Lush green valleys\\"}"
                                }
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.review.rating").value(4))
                .andExpect(jsonPath("$.review.recommended").value(true))
                .andExpect(jsonPath("$.review.verifiedVisit").value(false))
                .andReturn();

        int reviewId = new JSONObject(revRes.getResponse().getContentAsString()).getJSONObject("review").getInt("reviewId");

        // Duplicate review on same destination by same traveler is rejected (409 Conflict)
        mockMvc.perform(post("/destinations/" + destId + "/review")
                        .header("Authorization", "Bearer " + travelerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"rating\":5,\"comment\":\"Duplicate\",\"recommended\":true}"))
                .andExpect(status().isConflict());

        // 5. Traveler edits own review -> updates recommendation & rating
        mockMvc.perform(put("/reviews/" + reviewId)
                        .header("Authorization", "Bearer " + travelerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "rating": 5,
                                  "recommended": true,
                                  "recommendationReason": "Sunrise at Arthur's Seat was unforgettable!",
                                  "comment": "Updated after revisiting - worth every rupee."
                                }
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.review.rating").value(5));

        // Other traveler cannot edit first traveler's review (403)
        mockMvc.perform(put("/reviews/" + reviewId)
                        .header("Authorization", "Bearer " + traveler2Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"rating\":1,\"comment\":\"Hijack\",\"recommended\":false}"))
                .andExpect(status().isForbidden());

        // 6. Other traveler marks helpful & reports review -> Admin sees & dismisses report
        mockMvc.perform(post("/reviews/" + reviewId + "/helpful")
                        .header("Authorization", "Bearer " + traveler2Token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.helpfulCount").value(1));

        mockMvc.perform(post("/reviews/" + reviewId + "/report")
                        .header("Authorization", "Bearer " + traveler2Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"reason\":\"Checking moderation workflow\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.review.reported").value(true));

        mockMvc.perform(put("/admin/reviews/" + reviewId + "/dismiss-report")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.review.reported").value(false));

        // 7. Summary endpoint returns distribution & recommendation counts
        MvcResult sumRes = mockMvc.perform(get("/destinations/" + destId + "/reviews/summary"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalReviews").value(1))
                .andExpect(jsonPath("$.recommendedCount").value(1))
                .andReturn();
        assertEquals(5.0, new JSONObject(sumRes.getResponse().getContentAsString()).getDouble("averageRating"));

        // 8. Owner deletes review -> average resets to 0.0
        mockMvc.perform(delete("/reviews/" + reviewId)
                        .header("Authorization", "Bearer " + travelerToken))
                .andExpect(status().isOk());

        mockMvc.perform(get("/destinations/" + destId))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.rating").value(0.0));
    }
}
