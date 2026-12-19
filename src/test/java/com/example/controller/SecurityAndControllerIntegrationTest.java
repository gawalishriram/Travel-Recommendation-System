package com.example.controller;

import static org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;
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
class SecurityAndControllerIntegrationTest {

    @Autowired private WebApplicationContext context;
    @Autowired private UserRepository userRepository;
    @Autowired private AdminRepository adminRepository;
    @Autowired private PasswordEncoder passwordEncoder;
    @Autowired private JwtService jwtService;

    private MockMvc mockMvc;

    private String travelerToken;
    private String contributorToken;
    private String adminToken;

    @BeforeEach
    void setUp() {
        mockMvc = MockMvcBuilders.webAppContextSetup(context)
                .apply(springSecurity())
                .build();

        User traveler = new User();
        traveler.setName("Test Traveler");
        traveler.setEmail("test.traveler@gmail.com");
        traveler.setMobile("9111111111");
        traveler.setGender("Male");
        traveler.setAddress("Pune");
        traveler.setPassword(passwordEncoder.encode("Secret123"));
        traveler.setRole(Role.ROLE_USER);
        traveler.setActive(true);
        traveler = userRepository.save(traveler);
        travelerToken = jwtService.generateToken(traveler.getUserId(), traveler.getEmail(), "ROLE_USER");

        User contributor = new User();
        contributor.setName("Test Contributor");
        contributor.setEmail("test.contributor@gmail.com");
        contributor.setMobile("9222222222");
        contributor.setGender("Female");
        contributor.setAddress("Manali");
        contributor.setPassword(passwordEncoder.encode("Secret123"));
        contributor.setRole(Role.ROLE_CONTRIBUTOR);
        contributor.setActive(true);
        contributor = userRepository.save(contributor);
        contributorToken = jwtService.generateToken(contributor.getUserId(), contributor.getEmail(), "ROLE_CONTRIBUTOR");

        Admin admin = new Admin();
        admin.setEmail("test.admin@travelai.com");
        admin.setPassword(passwordEncoder.encode("AdminSecret123"));
        admin.setRole("ROLE_ADMIN");
        admin = adminRepository.save(admin);
        adminToken = jwtService.generateToken(admin.getAdminId(), admin.getEmail(), "ROLE_ADMIN");
    }

    @Test
    void publicEndpointsAreAccessibleWithoutAuth() throws Exception {
        mockMvc.perform(get("/destinations")).andExpect(status().isOk());
        mockMvc.perform(get("/packages")).andExpect(status().isOk());
        mockMvc.perform(get("/reviews/recent")).andExpect(status().isOk());
    }

    @Test
    void protectedEndpointsEnforceRoleBasedAccess() throws Exception {
        // Unauthenticated cannot access bookings or contributor or admin
        mockMvc.perform(get("/bookings/my-bookings")).andExpect(status().isForbidden());
        mockMvc.perform(get("/contributor/dashboard")).andExpect(status().isForbidden());
        mockMvc.perform(get("/admin/dashboard")).andExpect(status().isForbidden());

        // Traveler can access bookings, but NOT contributor or admin
        mockMvc.perform(get("/bookings/my-bookings")
                        .header("Authorization", "Bearer " + travelerToken))
                .andExpect(status().isOk());
        mockMvc.perform(get("/contributor/dashboard")
                        .header("Authorization", "Bearer " + travelerToken))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/admin/dashboard")
                        .header("Authorization", "Bearer " + travelerToken))
                .andExpect(status().isForbidden());

        // Contributor can access contributor studio, but NOT admin or traveler favorites
        mockMvc.perform(get("/contributor/dashboard")
                        .header("Authorization", "Bearer " + contributorToken))
                .andExpect(status().isOk());
        mockMvc.perform(get("/admin/dashboard")
                        .header("Authorization", "Bearer " + contributorToken))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/favorites")
                        .header("Authorization", "Bearer " + contributorToken))
                .andExpect(status().isForbidden());

        // Admin can access admin dashboard & pending approvals
        mockMvc.perform(get("/admin/dashboard")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk());
        mockMvc.perform(get("/admin/destinations/pending")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk());
    }

    @Test
    void loginEndpointAuthenticatesAcrossRoles() throws Exception {
        // Traveler login
        mockMvc.perform(post("/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"test.traveler@gmail.com\",\"password\":\"Secret123\",\"role\":\"USER\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.role").value("ROLE_USER"))
                .andExpect(jsonPath("$.token").isNotEmpty());

        // Contributor login
        mockMvc.perform(post("/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"test.contributor@gmail.com\",\"password\":\"Secret123\",\"role\":\"CONTRIBUTOR\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.role").value("ROLE_CONTRIBUTOR"))
                .andExpect(jsonPath("$.token").isNotEmpty());

        // Admin login
        mockMvc.perform(post("/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"test.admin@travelai.com\",\"password\":\"AdminSecret123\",\"role\":\"ADMIN\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.role").value("ROLE_ADMIN"))
                .andExpect(jsonPath("$.token").isNotEmpty());

        // Role mismatch (Traveler attempting Admin portal login)
        mockMvc.perform(post("/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"test.traveler@gmail.com\",\"password\":\"Secret123\",\"role\":\"ADMIN\"}"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.message").value("This account does not have administrator privileges."));

        // Wrong password
        mockMvc.perform(post("/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"test.traveler@gmail.com\",\"password\":\"WrongPassword\",\"role\":\"USER\"}"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.message").value("Invalid email or password."));

        // Inactive user account returns 403
        User inactive = userRepository.findByEmail("test.traveler@gmail.com").orElseThrow();
        inactive.setActive(false);
        userRepository.save(inactive);
        mockMvc.perform(post("/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"test.traveler@gmail.com\",\"password\":\"Secret123\",\"role\":\"USER\"}"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.message").value("Your account is currently inactive."));
    }

    @Test
    void forgotPasswordReturnsServiceUnavailableWhenMailNotConfigured() throws Exception {
        mockMvc.perform(post("/users/forgot-password")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"test.traveler@gmail.com\"}"))
                .andExpect(status().isServiceUnavailable())
                .andExpect(jsonPath("$.success").value(false));
    }
}
