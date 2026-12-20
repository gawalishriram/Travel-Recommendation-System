package com.example.controller;

import static org.hamcrest.Matchers.greaterThanOrEqualTo;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.is;
import static org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity;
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
class LocationAndGeolocationIntegrationTest {

    @Autowired private WebApplicationContext context;
    @Autowired private UserRepository userRepository;
    @Autowired private AdminRepository adminRepository;
    @Autowired private PasswordEncoder passwordEncoder;
    @Autowired private JwtService jwtService;

    private MockMvc mockMvc;
    private String contributorToken;
    private String travelerToken;
    private String adminToken;

    @BeforeEach
    void setUp() {
        mockMvc = MockMvcBuilders.webAppContextSetup(context)
                .apply(springSecurity())
                .build();

        User contributor = new User();
        contributor.setName("Geo Contributor");
        contributor.setEmail("geo.contrib@gmail.com");
        contributor.setMobile("9512345678");
        contributor.setGender("Female");
        contributor.setAddress("Pune");
        contributor.setPassword(passwordEncoder.encode("Secret@123"));
        contributor.setRole(Role.ROLE_CONTRIBUTOR);
        contributor.setActive(true);
        contributor = userRepository.save(contributor);
        contributorToken = jwtService.generateToken(contributor.getUserId(), contributor.getEmail(), "ROLE_CONTRIBUTOR");

        User traveler = new User();
        traveler.setName("Geo Traveler");
        traveler.setEmail("geo.traveler@gmail.com");
        traveler.setMobile("9512345679");
        traveler.setGender("Male");
        traveler.setAddress("Mumbai");
        traveler.setPassword(passwordEncoder.encode("Secret@123"));
        traveler.setRole(Role.ROLE_USER);
        traveler.setActive(true);
        traveler = userRepository.save(traveler);
        travelerToken = jwtService.generateToken(traveler.getUserId(), traveler.getEmail(), "ROLE_USER");

        Admin admin = new Admin();
        admin.setEmail("geo.admin@travelai.com");
        admin.setPassword(passwordEncoder.encode("Admin@123"));
        admin.setRole("ROLE_ADMIN");
        admin = adminRepository.save(admin);
        adminToken = jwtService.generateToken(admin.getAdminId(), admin.getEmail(), "ROLE_ADMIN");
    }

    @Test
    void geocodingProxySearchReverseAndValidationWorkProperly() throws Exception {
        mockMvc.perform(get("/location/search").param("q", "Mahabaleshwar"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(greaterThanOrEqualTo(1))))
                .andExpect(jsonPath("$[0].latitude").isNumber())
                .andExpect(jsonPath("$[0].longitude").isNumber());

        mockMvc.perform(get("/location/search").param("q", "a"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.success", is(false)));

        mockMvc.perform(get("/location/reverse")
                        .param("lat", "17.9307")
                        .param("lng", "73.6477"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.displayName").isNotEmpty())
                .andExpect(jsonPath("$.latitude", is(17.9307)))
                .andExpect(jsonPath("$.longitude", is(73.6477)));

        mockMvc.perform(get("/location/reverse")
                        .param("lat", "95.0")
                        .param("lng", "73.6477"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void destinationSavesFullAddressValidatesCoordsAndEnforcesRoles() throws Exception {
        // Invalid single coordinate rejected
        mockMvc.perform(post("/destinations")
                        .header("Authorization", "Bearer " + contributorToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "name": "Partial Coord Spot",
                                  "description": "Missing longitude test",
                                  "country": "India",
                                  "state": "Maharashtra",
                                  "city": "Satara",
                                  "category": "Mountains",
                                  "season": "Winter",
                                  "budget": 5000,
                                  "latitude": 17.9307
                                }
                                """))
                .andExpect(status().isBadRequest());

        // Out-of-range coordinate rejected by DTO validation
        mockMvc.perform(post("/destinations")
                        .header("Authorization", "Bearer " + contributorToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "name": "Invalid Range Spot",
                                  "description": "Out of bounds latitude test",
                                  "country": "India",
                                  "state": "Maharashtra",
                                  "city": "Satara",
                                  "category": "Mountains",
                                  "season": "Winter",
                                  "budget": 5000,
                                  "latitude": 120.5,
                                  "longitude": 73.6477
                                }
                                """))
                .andExpect(status().isBadRequest());

        // Traveler blocked from creating destinations
        mockMvc.perform(post("/destinations")
                        .header("Authorization", "Bearer " + travelerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "name": "Blocked Spot",
                                  "description": "Traveler cannot create destination",
                                  "country": "India",
                                  "state": "Maharashtra",
                                  "city": "Pune",
                                  "category": "City",
                                  "season": "All Year",
                                  "budget": 3000,
                                  "latitude": 18.5204,
                                  "longitude": 73.8567
                                }
                                """))
                .andExpect(status().isForbidden());

        // Valid creation persists fullAddress + coordinates + location label
        MvcResult created = mockMvc.perform(post("/destinations")
                        .header("Authorization", "Bearer " + contributorToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "name": "Kaas Plateau",
                                  "description": "UNESCO Valley of Flowers in Sahyadri range.",
                                  "country": "India",
                                  "state": "Maharashtra",
                                  "city": "Satara",
                                  "location": "Satara, Maharashtra, India",
                                  "fullAddress": "Kaas Pathar Road, Satara District, Maharashtra 415002, India",
                                  "category": "Nature",
                                  "season": "Monsoon",
                                  "budget": 6500,
                                  "latitude": 17.7219,
                                  "longitude": 73.8229
                                }
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.fullAddress", is("Kaas Pathar Road, Satara District, Maharashtra 415002, India")))
                .andExpect(jsonPath("$.latitude", is(17.7219)))
                .andExpect(jsonPath("$.longitude", is(73.8229)))
                .andReturn();

        int destId = new JSONObject(created.getResponse().getContentAsString()).getInt("destinationId");

        // Admin approves and Traveler sees fullAddress
        mockMvc.perform(put("/admin/destinations/" + destId + "/approve")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk());

        mockMvc.perform(get("/destinations/" + destId))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.fullAddress", is("Kaas Pathar Road, Satara District, Maharashtra 415002, India")))
                .andExpect(jsonPath("$.location", is("Satara, Maharashtra, India")));
    }
}
