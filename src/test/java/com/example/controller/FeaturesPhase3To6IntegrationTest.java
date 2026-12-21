package com.example.controller;

import static org.hamcrest.Matchers.greaterThanOrEqualTo;
import static org.hamcrest.Matchers.hasSize;
import static org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.math.BigDecimal;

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

import com.example.enums.ApprovalStatus;
import com.example.enums.Role;
import com.example.model.Admin;
import com.example.model.Destination;
import com.example.model.User;
import com.example.repository.AdminRepository;
import com.example.repository.DestinationRepository;
import com.example.repository.UserRepository;
import com.example.security.JwtService;

@SpringBootTest
@Transactional
class FeaturesPhase3To6IntegrationTest {

    @Autowired private WebApplicationContext context;
    @Autowired private UserRepository userRepository;
    @Autowired private AdminRepository adminRepository;
    @Autowired private DestinationRepository destinationRepository;
    @Autowired private PasswordEncoder passwordEncoder;
    @Autowired private JwtService jwtService;

    private MockMvc mockMvc;
    private String travelerToken;
    private String otherTravelerToken;
    private String contributorToken;
    private String adminToken;
    private Integer destinationId;

    @BeforeEach
    void setUp() {
        mockMvc = MockMvcBuilders.webAppContextSetup(context)
                .apply(springSecurity())
                .build();

        User traveler = new User();
        traveler.setName("Phase Traveler");
        traveler.setEmail("phase.traveler@gmail.com");
        traveler.setMobile("9611111111");
        traveler.setGender("Male");
        traveler.setAddress("Pune");
        traveler.setPassword(passwordEncoder.encode("Secret@123"));
        traveler.setRole(Role.ROLE_USER);
        traveler.setActive(true);
        traveler = userRepository.save(traveler);
        travelerToken = jwtService.generateToken(traveler.getUserId(), traveler.getEmail(), "ROLE_USER");

        User otherTraveler = new User();
        otherTraveler.setName("Other Traveler");
        otherTraveler.setEmail("phase.other@gmail.com");
        otherTraveler.setMobile("9622222222");
        otherTraveler.setGender("Female");
        otherTraveler.setAddress("Mumbai");
        otherTraveler.setPassword(passwordEncoder.encode("Secret@123"));
        otherTraveler.setRole(Role.ROLE_USER);
        otherTraveler.setActive(true);
        otherTraveler = userRepository.save(otherTraveler);
        otherTravelerToken = jwtService.generateToken(otherTraveler.getUserId(), otherTraveler.getEmail(), "ROLE_USER");

        User contributor = new User();
        contributor.setName("Phase Contributor");
        contributor.setEmail("phase.contrib@gmail.com");
        contributor.setMobile("9633333333");
        contributor.setGender("Female");
        contributor.setAddress("Satara");
        contributor.setPassword(passwordEncoder.encode("Secret@123"));
        contributor.setRole(Role.ROLE_CONTRIBUTOR);
        contributor.setActive(true);
        contributor = userRepository.save(contributor);
        contributorToken = jwtService.generateToken(contributor.getUserId(), contributor.getEmail(), "ROLE_CONTRIBUTOR");

        Admin admin = new Admin();
        admin.setEmail("phase.admin@travelai.com");
        admin.setPassword(passwordEncoder.encode("Admin@123"));
        admin.setRole("ROLE_ADMIN");
        admin = adminRepository.save(admin);
        adminToken = jwtService.generateToken(admin.getAdminId(), admin.getEmail(), "ROLE_ADMIN");

        Destination dest = new Destination();
        dest.setName("Kaas Plateau");
        dest.setDescription("Valley of flowers in Satara");
        dest.setCategory("Nature");
        dest.setSeason("Monsoon");
        dest.setBudget(new BigDecimal("3500.00"));
        dest.setCity("Satara");
        dest.setState("Maharashtra");
        dest.setCountry("India");
        dest.setLocation("Satara, Maharashtra, India");
        dest.setLatitude(17.7200);
        dest.setLongitude(73.8200);
        dest.setEntryFee("₹150 per person");
        dest.setOpeningHours("7:00 AM - 6:00 PM");
        dest.setTransportationInfo("ST buses from Satara");
        dest.setParkingInfo("Paid parking near gate");
        dest.setAccessibilityInfo("Paved boardwalk available");
        dest.setApprovalStatus(ApprovalStatus.APPROVED);
        dest.setActive(true);
        dest.setCreatedBy(contributor);
        dest = destinationRepository.save(dest);
        destinationId = dest.getDestinationId();
    }

    @Test
    void reviewPhotosPaginationAndAdminPhotoModerationWork() throws Exception {
        String reviewBody = """
                {
                  "rating": 5,
                  "comment": "Amazing wildflowers!",
                  "recommended": true,
                  "images": [
                    {
                      "imageUrl": "/uploads/reviews/kaas1.webp",
                      "storageProvider": "LOCAL",
                      "fileName": "kaas1.webp",
                      "contentType": "image/webp",
                      "fileSize": 12000,
                      "displayOrder": 0
                    }
                  ]
                }
                """;

        MvcResult createRes = mockMvc.perform(post("/destinations/" + destinationId + "/review")
                        .header("Authorization", "Bearer " + travelerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(reviewBody))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.review.images", hasSize(1)))
                .andReturn();

        JSONObject reviewObj = new JSONObject(createRes.getResponse().getContentAsString()).getJSONObject("review");
        int reviewId = reviewObj.getInt("reviewId");
        int imageId = reviewObj.getJSONArray("images").getJSONObject(0).getInt("imageId");

        mockMvc.perform(get("/destinations/" + destinationId + "/reviews/page")
                        .param("page", "0")
                        .param("size", "6"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content", hasSize(1)))
                .andExpect(jsonPath("$.content[0].images[0].imageUrl").value("/uploads/reviews/kaas1.webp"));

        // Other traveler cannot delete someone else's review photo
        mockMvc.perform(delete("/reviews/" + reviewId + "/images/" + imageId)
                        .header("Authorization", "Bearer " + otherTravelerToken))
                .andExpect(status().isForbidden());

        // Admin can remove the review photo and record audit log
        mockMvc.perform(delete("/admin/reviews/" + reviewId + "/images/" + imageId)
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk());

        mockMvc.perform(get("/admin/moderation-logs")
                        .param("entityType", "REVIEW_IMAGE")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content", hasSize(greaterThanOrEqualTo(1))));
    }

    @Test
    void destinationVideoModerationContributorDashboardAndTripPlannerWork() throws Exception {
        String videoBody = """
                {
                  "destinationId": %d,
                  "title": "Kaas Monsoon Clip",
                  "description": "Blooming plateau trails",
                  "videoUrl": "/uploads/videos/kaas.mp4",
                  "storageProvider": "LOCAL",
                  "contentType": "video/mp4",
                  "fileSize": 1024000
                }
                """.formatted(destinationId);

        MvcResult vidRes = mockMvc.perform(post("/contributor/videos")
                        .header("Authorization", "Bearer " + contributorToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(videoBody))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.approvalStatus").value("PENDING"))
                .andReturn();

        int videoId = new JSONObject(vidRes.getResponse().getContentAsString()).getInt("videoId");

        // Before approval, public list is empty
        mockMvc.perform(get("/destinations/" + destinationId + "/videos"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(0)));

        // Admin approves video
        mockMvc.perform(put("/admin/videos/" + videoId + "/approve")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.approvalStatus").value("APPROVED"));

        // Public list now includes approved video
        mockMvc.perform(get("/destinations/" + destinationId + "/videos"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(1)));

        // Contributor dashboard reflects approved video count
        mockMvc.perform(get("/contributor/dashboard")
                        .header("Authorization", "Bearer " + contributorToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalVideos").value(1))
                .andExpect(jsonPath("$.approvedVideos").value(1));

        // Practical destination fields returned cleanly
        mockMvc.perform(get("/destinations/" + destinationId))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.entryFee").value("₹150 per person"))
                .andExpect(jsonPath("$.openingHours").value("7:00 AM - 6:00 PM"));

        // Smart Trip Planner CRUD + share token isolation
        String tripBody = """
                {
                  "title": "Satara Flower Trail",
                  "isPublic": true,
                  "stops": [{ "destinationId": %d, "notes": "Early morning" }]
                }
                """.formatted(destinationId);

        MvcResult tripRes = mockMvc.perform(post("/itineraries")
                        .header("Authorization", "Bearer " + travelerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(tripBody))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.title").value("Satara Flower Trail"))
                .andReturn();

        JSONObject tripObj = new JSONObject(tripRes.getResponse().getContentAsString());
        int itineraryId = tripObj.getInt("itineraryId");
        String shareToken = tripObj.getString("shareToken");

        // Another traveler cannot read private/owned trip endpoint directly
        mockMvc.perform(get("/itineraries/" + itineraryId)
                        .header("Authorization", "Bearer " + otherTravelerToken))
                .andExpect(status().isForbidden());

        // Public share endpoint works read-only
        mockMvc.perform(get("/itineraries/share/" + shareToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.title").value("Satara Flower Trail"))
                .andExpect(jsonPath("$.stops", hasSize(1)));
    }
}
