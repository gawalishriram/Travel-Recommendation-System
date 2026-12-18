package com.example.service;

import java.util.List;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.example.dto.FavoriteDTO;
import com.example.exception.DestinationNotFoundException;
import com.example.exception.UserNotFoundException;
import com.example.model.Destination;
import com.example.model.Favorite;
import com.example.repository.DestinationRepository;
import com.example.repository.FavoriteRepository;
import com.example.repository.UserRepository;

@Service
public class FavoriteServiceImpl implements FavoriteService {

    private final FavoriteRepository favoriteRepository;
    private final UserRepository userRepository;
    private final DestinationRepository destinationRepository;

    public FavoriteServiceImpl(
            FavoriteRepository favoriteRepository,
            UserRepository userRepository,
            DestinationRepository destinationRepository) {
        this.favoriteRepository = favoriteRepository;
        this.userRepository = userRepository;
        this.destinationRepository = destinationRepository;
    }

    @Override
    @Transactional
    public void addFavorite(Integer userId, Integer destinationId) {
        if (!userRepository.existsById(userId)) {
            throw new UserNotFoundException("User not found");
        }
        if (!destinationRepository.existsById(destinationId)) {
            throw new DestinationNotFoundException("Destination not found");
        }
        favoriteRepository.insertFavoriteIfAbsent(userId, destinationId);
    }

    @Override
    @Transactional
    public void removeFavorite(Integer userId, Integer destinationId) {
        favoriteRepository.deleteByUser_UserIdAndDestination_DestinationId(userId, destinationId);
    }

    @Override
    @Transactional(readOnly = true)
    public List<FavoriteDTO> getUserFavorites(Integer userId) {
        return favoriteRepository.findByUser_UserIdOrderByCreatedAtDesc(userId)
                .stream()
                .map(this::convertToDTO)
                .toList();
    }

    private FavoriteDTO convertToDTO(Favorite favorite) {
        Destination d = favorite.getDestination();
        FavoriteDTO dto = new FavoriteDTO();
        dto.setFavoriteId(favorite.getFavoriteId());
        dto.setDestinationId(d.getDestinationId());
        dto.setName(d.getName());
        dto.setDescription(d.getDescription());
        dto.setBudget(d.getBudget());
        dto.setSeason(d.getSeason());
        dto.setCategory(d.getCategory());
        dto.setRating(d.getRating());
        dto.setLocation(d.getLocation());
        dto.setImageUrl(d.getImageUrl());
        dto.setCreatedAt(favorite.getCreatedAt());
        return dto;
    }
}
