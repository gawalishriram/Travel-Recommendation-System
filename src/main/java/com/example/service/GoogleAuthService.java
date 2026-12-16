package com.example.service;

import java.util.Map;

public interface GoogleAuthService {

    Map<String, Object> getGoogleAuthConfig();

    Map<String, Object> authenticateWithGoogle(String credential);
}
