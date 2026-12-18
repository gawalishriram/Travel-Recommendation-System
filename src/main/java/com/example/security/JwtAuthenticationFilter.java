package com.example.security;

import java.io.IOException;
import java.util.Collections;

import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import com.example.repository.AdminRepository;
import com.example.repository.UserRepository;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

@Component
public class JwtAuthenticationFilter extends OncePerRequestFilter {

    private final JwtService jwtService;
    private final UserRepository userRepository;
    private final AdminRepository adminRepository;

    public JwtAuthenticationFilter(
            JwtService jwtService,
            UserRepository userRepository,
            AdminRepository adminRepository) {
        this.jwtService = jwtService;
        this.userRepository = userRepository;
        this.adminRepository = adminRepository;
    }

    @Override
    protected void doFilterInternal(
            HttpServletRequest request,
            HttpServletResponse response,
            FilterChain filterChain)
            throws ServletException, IOException {

        String authorization = request.getHeader("Authorization");
        if (authorization == null || !authorization.startsWith("Bearer ")) {
            filterChain.doFilter(request, response);
            return;
        }

        String token = authorization.substring(7).trim();
        if (token.isEmpty() || !jwtService.isTokenValid(token)) {
            SecurityContextHolder.clearContext();
            filterChain.doFilter(request, response);
            return;
        }

        try {
            Integer userId = jwtService.extractUserId(token);
            String role = jwtService.extractRole(token);
            int tokenVersion = jwtService.extractTokenVersion(token);

            if (userId != null && role != null && !role.isBlank()
                    && SecurityContextHolder.getContext().getAuthentication() == null) {

                String authorityName = role.startsWith("ROLE_") ? role : "ROLE_" + role.toUpperCase();

                boolean accountValid;
                if ("ROLE_ADMIN".equals(authorityName)) {
                    accountValid = adminRepository.findById(userId)
                            .map(a -> a.getTokenVersion() == tokenVersion)
                            .orElseGet(() -> userRepository.findById(userId)
                                    .map(u -> u.isActive()
                                            && "ROLE_ADMIN".equals(u.getRole().name())
                                            && u.getTokenVersion() == tokenVersion)
                                    .orElse(false));
                } else {
                    accountValid = userRepository.findById(userId)
                            .map(u -> u.isActive()
                                    && u.getRole().name().equals(authorityName)
                                    && u.getTokenVersion() == tokenVersion)
                            .orElse(false);
                }

                if (accountValid) {
                    UsernamePasswordAuthenticationToken authentication =
                            new UsernamePasswordAuthenticationToken(
                                    String.valueOf(userId),
                                    null,
                                    Collections.singletonList(new SimpleGrantedAuthority(authorityName))
                            );
                    SecurityContextHolder.getContext().setAuthentication(authentication);
                } else {
                    SecurityContextHolder.clearContext();
                }
            }
        } catch (Exception ex) {
            SecurityContextHolder.clearContext();
        }

        filterChain.doFilter(request, response);
    }
}
