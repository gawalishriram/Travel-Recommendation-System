package com.example.controller;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.greaterThanOrEqualTo;
import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.notNullValue;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.math.BigDecimal;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.Base64;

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

import com.example.enums.ApprovalStatus;
import com.example.enums.Role;
import com.example.model.Destination;
import com.example.model.TravelPackage;
import com.example.model.User;
import com.example.repository.DestinationRepository;
import com.example.repository.TravelPackageRepository;
import com.example.repository.UserRepository;
import com.example.security.JwtService;

@SpringBootTest
@Transactional
class DiscoveryAndAuthIntegrationTest {

    @Autowired private WebApplicationContext context;
    @Autowired private UserRepository userRepository;
    @Autowired private DestinationRepository destinationRepository;
    @Autowired private TravelPackageRepository travelPackageRepository;
    @Autowired private PasswordEncoder passwordEncoder;
    @Autowired private JwtService jwtService;

    private MockMvc mockMvc;

    private User traveler1;
    private User traveler2;
    private User googleTraveler;
    private String traveler1Token;
    private String traveler2Token;
    private Destination mountainDest;

    @BeforeEach
    void setUp() {
        mockMvc = MockMvcBuilders.webAppContextSetup(context)
                .apply(springSecurity())
                .build();

        traveler1 = new User();
        traveler1.setName("Integration Traveler One");
        traveler1.setEmail("discovery.one@gmail.com");
        traveler1.setMobile("9333333331");
        traveler1.setGender("Male");
        traveler1.setAddress("Pune");
        traveler1.setPassword(passwordEncoder.encode("Secret123"));
        traveler1.setRole(Role.ROLE_USER);
        traveler1.setActive(true);
        traveler1 = userRepository.save(traveler1);
        traveler1Token = jwtService.generateToken(traveler1.getUserId(), traveler1.getEmail(), "ROLE_USER");

        traveler2 = new User();
        traveler2.setName("Integration Traveler Two");
        traveler2.setEmail("discovery.two@gmail.com");
        traveler2.setMobile("9333333332");
        traveler2.setGender("Female");
        traveler2.setAddress("Mumbai");
        traveler2.setPassword(passwordEncoder.encode("Secret123"));
        traveler2.setRole(Role.ROLE_USER);
        traveler2.setActive(true);
        traveler2 = userRepository.save(traveler2);
        traveler2Token = jwtService.generateToken(traveler2.getUserId(), traveler2.getEmail(), "ROLE_USER");

        googleTraveler = new User();
        googleTraveler.setName("Google Only User");
        googleTraveler.setEmail("google.only.test@gmail.com");
        googleTraveler.setGoogleId("sub-google-only-test");
        googleTraveler.setAuthProvider("GOOGLE");
        googleTraveler.setRole(Role.ROLE_USER);
        googleTraveler.setActive(true);
        googleTraveler = userRepository.save(googleTraveler);

        mountainDest = new Destination();
        mountainDest.setName("MunnarTest Peaks");
        mountainDest.setDescription("Misty tea hills and scenic mountain trails in Kerala.");
        mountainDest.setCategory("Mountain");
        mountainDest.setSeason("Winter");
        mountainDest.setCountry("India");
        mountainDest.setState("Kerala");
        mountainDest.setCity("Munnar");
        mountainDest.setLocation("Munnar, Kerala, India");
        mountainDest.setBudget(BigDecimal.valueOf(12000));
        mountainDest.setTypicalDurationDays(3);
        mountainDest.setRating(4.7);
        mountainDest.setPopularityScore(15);
        mountainDest.setLatitude(10.0889);
        mountainDest.setLongitude(77.0595);
        mountainDest.setHighlights("Tea Estates, Eravikulam National Park");
        mountainDest.setApprovalStatus(ApprovalStatus.APPROVED);
        mountainDest.setActive(true);
        mountainDest = destinationRepository.save(mountainDest);

        TravelPackage pkg = new TravelPackage();
        pkg.setDestination(mountainDest);
        pkg.setName("MunnarTest Escape Pack");
        pkg.setDescription("3-day guided tea hills escape.");
        pkg.setPricePerPerson(BigDecimal.valueOf(8500));
        pkg.setDays(3);
        pkg.setNights(2);
        pkg.setMaxTravelers(12);
        pkg.setApprovalStatus(ApprovalStatus.APPROVED);
        pkg.setActive(true);
        travelPackageRepository.save(pkg);
    }

    @Test
    void googleConfigAndPaymentConfigEndpointsRespondCleanly() throws Exception {
        mockMvc.perform(get("/auth/google-config"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.enabled").isBoolean())
                .andExpect(jsonPath("$.clientId", notNullValue()));

        mockMvc.perform(get("/payments/config"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.gateway").value("RAZORPAY"))
                .andExpect(jsonPath("$.configured").isBoolean());

        mockMvc.perform(post("/auth/google")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"credential\":\"invalid.token.value\"}"))
                .andExpect(status().is4xxClientError());

        mockMvc.perform(post("/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"google.only.test@gmail.com\",\"password\":\"Anything123\",\"role\":\"USER\"}"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.message", containsString("Continue with Google")));
    }

    @Test
    void destinationDiscoverySuggestionsNearbyAndRecentlyViewedWorkEndToEnd() throws Exception {
        mockMvc.perform(get("/destinations/suggestions").param("q", "MunnarTest"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[*].label", hasItem("MunnarTest Peaks")));

        mockMvc.perform(get("/destinations/page")
                        .param("category", "Mountains")
                        .param("minRating", "4.0")
                        .param("q", "MunnarTest"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements", greaterThanOrEqualTo(1)))
                .andExpect(jsonPath("$.destinations[0].name").value("MunnarTest Peaks"));

        mockMvc.perform(get("/destinations/nearby")
                        .param("lat", "10.0889")
                        .param("lng", "77.0595")
                        .param("radiusKm", "25"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[*].name", hasItem("MunnarTest Peaks")));

        mockMvc.perform(get("/destinations/nearby")
                        .param("city", "Pune")
                        .param("radiusKm", "200"))
                .andExpect(status().isOk());

        mockMvc.perform(post("/destinations/" + mountainDest.getDestinationId() + "/view")
                        .header("Authorization", "Bearer " + traveler1Token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.recorded").value(true));

        mockMvc.perform(get("/destinations/recently-viewed")
                        .header("Authorization", "Bearer " + traveler1Token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[*].name", hasItem("MunnarTest Peaks")));

        mockMvc.perform(get("/destinations/" + mountainDest.getDestinationId() + "/similar"))
                .andExpect(status().isOk());
    }

    @Test
    void packagesAndTripFinderRecommendationsReturnBackendMatches() throws Exception {
        mockMvc.perform(get("/packages")
                        .param("q", "MunnarTest")
                        .param("sortBy", "price_desc"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].name").value("MunnarTest Escape Pack"));

        mockMvc.perform(post("/recommendations")
                        .header("Authorization", "Bearer " + traveler1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "startingLocation": "Pune",
                                  "preferredType": "Mountains",
                                  "budget": 15000,
                                  "durationDays": 3,
                                  "numberOfTravelers": 2,
                                  "season": "Winter",
                                  "interests": ["tea", "hills"]
                                }
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].matchScore", notNullValue()))
                .andExpect(jsonPath("$[0].matchExplanation", notNullValue()));

        mockMvc.perform(get("/recommendations/sections")
                        .header("Authorization", "Bearer " + traveler1Token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.recommendedForYou").isArray())
                .andExpect(jsonPath("$.trending").isArray())
                .andExpect(jsonPath("$.budgetFriendly").isArray())
                .andExpect(jsonPath("$.weekendGetaways").isArray());
    }

    @Test
    void profileImageUploadEnforcesOwnershipAndPersistsImageUrl() throws Exception {
        // Cross-user profile read & photo upload blocked (403)
        mockMvc.perform(get("/users/userProfile/" + traveler1.getUserId())
                        .header("Authorization", "Bearer " + traveler2Token))
                .andExpect(status().isForbidden());

        byte[] tinyPng = Base64.getDecoder().decode(
                "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=="
        );
        MockMultipartFile file = new MockMultipartFile("file", "avatar.png", "image/png", tinyPng);

        mockMvc.perform(multipart("/users/" + traveler1.getUserId() + "/profile-image")
                        .file(file)
                        .header("Authorization", "Bearer " + traveler2Token))
                .andExpect(status().isForbidden());

        MvcResult uploadResult = mockMvc.perform(multipart("/users/" + traveler1.getUserId() + "/profile-image")
                        .file(file)
                        .header("Authorization", "Bearer " + traveler1Token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success").value(true))
                .andExpect(jsonPath("$.imageUrl", containsString("/uploads/profiles/")))
                .andReturn();

        String body = uploadResult.getResponse().getContentAsString();
        String relPath = new org.json.JSONObject(body).getString("imageUrl");
        String fileName = relPath.substring(relPath.lastIndexOf('/') + 1);
        Path storedFile = Paths.get("uploads", "profiles", fileName);
        try {
            assertTrue(Files.exists(storedFile));
        } finally {
            Files.deleteIfExists(storedFile);
        }
    }
}
