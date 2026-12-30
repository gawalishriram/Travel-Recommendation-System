package com.example.controller;

import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.nullValue;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.nio.charset.StandardCharsets;

import javax.imageio.ImageIO;

import org.json.JSONObject;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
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

    @Test
    void reviewFiltersSelfVoteProtectionAndVotedFlag() throws Exception {
        MvcResult createRes = mockMvc.perform(post("/destinations")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "name": "Lonavala Review Filter Test",
                                  "description": "Hill station near Pune",
                                  "budget": 4500,
                                  "season": "Monsoon",
                                  "category": "Mountains",
                                  "country": "India",
                                  "state": "Maharashtra",
                                  "city": "Lonavala"
                                }
                                """))
                .andExpect(status().isCreated())
                .andReturn();
        int destId = new JSONObject(createRes.getResponse().getContentAsString()).getInt("destinationId");

        // Traveler 1 submits 5-star recommended review with a photo
        MvcResult r1Res = mockMvc.perform(post("/destinations/" + destId + "/review")
                        .header("Authorization", "Bearer " + travelerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "rating": 5,
                                  "recommended": true,
                                  "comment": "Lush green hills and waterfalls!",
                                  "images": [{"imageUrl": "/uploads/reviews/sample1.jpg"}]
                                }
                                """))
                .andExpect(status().isOk())
                .andReturn();
        int rev1Id = new JSONObject(r1Res.getResponse().getContentAsString())
                .getJSONObject("review").getInt("reviewId");

        // Traveler 2 submits 2-star not-recommended review without photos
        mockMvc.perform(post("/destinations/" + destId + "/review")
                        .header("Authorization", "Bearer " + traveler2Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "rating": 2,
                                  "recommended": false,
                                  "comment": "Too crowded on weekends."
                                }
                                """))
                .andExpect(status().isOk());

        // Author cannot vote helpful or report their own review
        mockMvc.perform(post("/reviews/" + rev1Id + "/helpful")
                        .header("Authorization", "Bearer " + travelerToken))
                .andExpect(status().isBadRequest());

        mockMvc.perform(post("/reviews/" + rev1Id + "/report")
                        .header("Authorization", "Bearer " + travelerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"reason\":\"Spam\"}"))
                .andExpect(status().isBadRequest());

        // Traveler 2 marks review 1 as helpful, and page endpoint reflects votedByCurrentUser=true
        mockMvc.perform(post("/reviews/" + rev1Id + "/helpful")
                        .header("Authorization", "Bearer " + traveler2Token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.voted").value(true))
                .andExpect(jsonPath("$.helpfulCount").value(1));

        mockMvc.perform(get("/destinations/" + destId + "/reviews/page")
                        .param("rating", "5")
                        .param("recommended", "true")
                        .param("withPhotos", "true")
                        .header("Authorization", "Bearer " + traveler2Token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(1))
                .andExpect(jsonPath("$.content[0].reviewId").value(rev1Id))
                .andExpect(jsonPath("$.content[0].votedByCurrentUser").value(true));

        // Filter not recommended returns only Traveler 2's review
        mockMvc.perform(get("/destinations/" + destId + "/reviews/page")
                        .param("recommended", "false"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(1))
                .andExpect(jsonPath("$.content[0].rating").value(2));

        // Summary includes withPhotosCount
        mockMvc.perform(get("/destinations/" + destId + "/reviews/summary"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.withPhotosCount").value(1))
                .andExpect(jsonPath("$.totalReviews").value(2));

        // DELETE /reviews/{id}/helpful removes vote, and repeated DELETE stays idempotent (never toggles ON)
        mockMvc.perform(delete("/reviews/" + rev1Id + "/helpful")
                        .header("Authorization", "Bearer " + traveler2Token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.voted").value(false))
                .andExpect(jsonPath("$.helpfulCount").value(0));

        mockMvc.perform(delete("/reviews/" + rev1Id + "/helpful")
                        .header("Authorization", "Bearer " + traveler2Token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.voted").value(false))
                .andExpect(jsonPath("$.helpfulCount").value(0));
    }

    @Test
    void securityPaginationMediaOwnershipAndAdminModerationAreEnforcedEndToEnd() throws Exception {
        // Create two more travelers for pagination & cross-user tests
        User t3 = new User();
        t3.setName("Pagination Traveler Three");
        t3.setEmail("rev.t3@gmail.com");
        t3.setMobile("9555555554");
        t3.setGender("Male");
        t3.setAddress("Pune");
        t3.setPassword(passwordEncoder.encode("Secret123"));
        t3.setRole(Role.ROLE_USER);
        t3.setActive(true);
        t3 = userRepository.save(t3);
        String traveler3Token = jwtService.generateToken(t3.getUserId(), t3.getEmail(), "ROLE_USER");

        User t4 = new User();
        t4.setName("Pagination Traveler Four");
        t4.setEmail("rev.t4@gmail.com");
        t4.setMobile("9555555555");
        t4.setGender("Female");
        t4.setAddress("Nashik");
        t4.setPassword(passwordEncoder.encode("Secret123"));
        t4.setRole(Role.ROLE_USER);
        t4.setActive(true);
        t4 = userRepository.save(t4);
        String traveler4Token = jwtService.generateToken(t4.getUserId(), t4.getEmail(), "ROLE_USER");

        MvcResult createRes = mockMvc.perform(post("/destinations")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "name": "Hampi Heritage Audit",
                                  "description": "UNESCO boulder ruins and temples.",
                                  "budget": 9000,
                                  "season": "Winter",
                                  "category": "Heritage",
                                  "country": "India",
                                  "state": "Karnataka",
                                  "city": "Hampi"
                                }
                                """))
                .andExpect(status().isCreated())
                .andReturn();
        int destId = new JSONObject(createRes.getResponse().getContentAsString()).getInt("destinationId");

        // Unauthenticated requests are rejected cleanly
        mockMvc.perform(post("/destinations/" + destId + "/review")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"rating\":5,\"comment\":\"Anon\"}"))
                .andExpect(status().is4xxClientError());

        // Real PNG upload succeeds; spoofed HTML upload fails
        ByteArrayOutputStream pngBytes = new ByteArrayOutputStream();
        ImageIO.write(new BufferedImage(2, 2, BufferedImage.TYPE_INT_RGB), "png", pngBytes);
        MockMultipartFile realPng = new MockMultipartFile("file", "hampi.png", "image/png", pngBytes.toByteArray());
        MvcResult uploadRes = mockMvc.perform(multipart("/media/upload-local")
                        .file(realPng)
                        .param("purpose", "review_image")
                        .header("Authorization", "Bearer " + travelerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success").value(true))
                .andReturn();
        String uploadedReviewUrl = new JSONObject(uploadRes.getResponse().getContentAsString()).getString("url");

        MockMultipartFile spoofed = new MockMultipartFile(
                "file", "bad.jpg", "image/jpeg", "<html>not-an-image</html>".getBytes(StandardCharsets.UTF_8));
        mockMvc.perform(multipart("/media/upload-local")
                        .file(spoofed)
                        .param("purpose", "review_image")
                        .header("Authorization", "Bearer " + travelerToken))
                .andExpect(status().isBadRequest());

        // Traveler 1 creates 5-star review with their uploaded photo; legacy review fields (no images, no reason) work for Traveler 2
        MvcResult r1 = mockMvc.perform(post("/destinations/" + destId + "/review")
                        .header("Authorization", "Bearer " + travelerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "rating": 5,
                                  "recommended": true,
                                  "comment": "Timeless stone carvings.",
                                  "aspectNotes": "{\\"tags\\":[\\"Natural Beauty\\",\\"Safety\\"]}",
                                  "images": [{"imageUrl": "%s", "storageProvider": "LOCAL"}]
                                }
                                """.formatted(uploadedReviewUrl)))
                .andExpect(status().isOk())
                .andReturn();
        int rev1Id = new JSONObject(r1.getResponse().getContentAsString()).getJSONObject("review").getInt("reviewId");

        // Traveler 1 edits own review keeping existing photo URL
        mockMvc.perform(put("/reviews/" + rev1Id)
                        .header("Authorization", "Bearer " + travelerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "rating": 5,
                                  "recommended": true,
                                  "comment": "Timeless stone carvings edited.",
                                  "images": [{"imageUrl": "%s", "storageProvider": "LOCAL"}]
                                }
                                """.formatted(uploadedReviewUrl)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.review.images", hasSize(1)));

        // Traveler 2 CANNOT hijack Traveler 1's review image OR attach /uploads/destinations/* OR malicious URL
        mockMvc.perform(post("/destinations/" + destId + "/review")
                        .header("Authorization", "Bearer " + traveler2Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "rating": 4,
                                  "comment": "Trying hijacked image",
                                  "images": [{"imageUrl": "%s"}]
                                }
                                """.formatted(uploadedReviewUrl)))
                .andExpect(status().isBadRequest());

        mockMvc.perform(post("/destinations/" + destId + "/review")
                        .header("Authorization", "Bearer " + traveler2Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "rating": 4,
                                  "comment": "Trying destination folder image",
                                  "images": [{"imageUrl": "/uploads/destinations/forbidden.jpg"}]
                                }
                                """))
                .andExpect(status().isBadRequest());

        // Add 3 more clean reviews (4 total across travelers 1-4) for sorting & multi-page pagination
        mockMvc.perform(post("/destinations/" + destId + "/review")
                        .header("Authorization", "Bearer " + traveler2Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"rating\":3,\"recommended\":true,\"comment\":\"Warm afternoon sun.\"}"))
                .andExpect(status().isOk());

        MvcResult r3 = mockMvc.perform(post("/destinations/" + destId + "/review")
                        .header("Authorization", "Bearer " + traveler3Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"rating\":1,\"recommended\":false,\"comment\":\"Long queues at main gate.\"}"))
                .andExpect(status().isOk())
                .andReturn();
        int rev3Id = new JSONObject(r3.getResponse().getContentAsString()).getJSONObject("review").getInt("reviewId");

        mockMvc.perform(post("/destinations/" + destId + "/review")
                        .header("Authorization", "Bearer " + traveler4Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"rating\":4,\"recommended\":true,\"comment\":\"Great bicycle rental loop.\"}"))
                .andExpect(status().isOk());

        // Contributor blocked from helpful votes & reporting; Traveler 2 cannot delete Traveler 1 review
        mockMvc.perform(post("/reviews/" + rev1Id + "/helpful")
                        .header("Authorization", "Bearer " + contributorToken))
                .andExpect(status().isForbidden());
        mockMvc.perform(post("/reviews/" + rev1Id + "/report")
                        .header("Authorization", "Bearer " + contributorToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"reason\":\"Spam\"}"))
                .andExpect(status().isForbidden());
        mockMvc.perform(delete("/reviews/" + rev1Id)
                        .header("Authorization", "Bearer " + traveler2Token))
                .andExpect(status().isForbidden());

        // Report > 500 chars rejected (400); valid report succeeds; duplicate report -> 409 Conflict
        mockMvc.perform(post("/reviews/" + rev3Id + "/report")
                        .header("Authorization", "Bearer " + travelerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"reason\":\"" + "x".repeat(501) + "\"}"))
                .andExpect(status().isBadRequest());

        mockMvc.perform(post("/reviews/" + rev3Id + "/report")
                        .header("Authorization", "Bearer " + travelerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"reason\":\"Spam content\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.review.reported").value(true));

        mockMvc.perform(post("/reviews/" + rev3Id + "/report")
                        .header("Authorization", "Bearer " + travelerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"reason\":\"Duplicate report\"}"))
                .andExpect(status().isConflict());

        // Public page masks moderation metadata while sorting & pagination pages 0 & 1 work accurately
        mockMvc.perform(get("/destinations/" + destId + "/reviews/page")
                        .param("sortBy", "highest")
                        .param("page", "0")
                        .param("size", "2"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(4))
                .andExpect(jsonPath("$.totalPages").value(2))
                .andExpect(jsonPath("$.last").value(false))
                .andExpect(jsonPath("$.content", hasSize(2)))
                .andExpect(jsonPath("$.content[0].rating").value(5))
                .andExpect(jsonPath("$.content[1].rating").value(4))
                .andExpect(jsonPath("$.content[0].reportReason").value(nullValue()));

        mockMvc.perform(get("/destinations/" + destId + "/reviews/page")
                        .param("sortBy", "highest")
                        .param("page", "1")
                        .param("size", "2"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.last").value(true))
                .andExpect(jsonPath("$.content", hasSize(2)))
                .andExpect(jsonPath("$.content[0].rating").value(3))
                .andExpect(jsonPath("$.content[1].rating").value(1))
                .andExpect(jsonPath("$.content[1].reportReason").value(nullValue()));

        // Admin sees report metadata in /admin/reviews, deletes rev3, and summary rating recomputes from (5+3+4)/3 = 4.0
        mockMvc.perform(get("/admin/reviews")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[?(@.reviewId == " + rev3Id + ")].reported").value(org.hamcrest.Matchers.hasItem(true)));

        mockMvc.perform(delete("/admin/reviews/" + rev3Id)
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk());

        MvcResult summaryAfter = mockMvc.perform(get("/destinations/" + destId + "/reviews/summary"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalReviews").value(3))
                .andReturn();
        assertEquals(4.0, new JSONObject(summaryAfter.getResponse().getContentAsString()).getDouble("averageRating"));

        // Clean up uploaded test file on disk by deleting review 1
        mockMvc.perform(delete("/reviews/" + rev1Id)
                        .header("Authorization", "Bearer " + travelerToken))
                .andExpect(status().isOk());
    }
}
