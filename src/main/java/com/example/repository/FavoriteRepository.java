package com.example.repository;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import com.example.model.Destination;
import com.example.model.Favorite;
import com.example.model.User;

@Repository
public interface FavoriteRepository extends JpaRepository<Favorite, Integer> {

    @EntityGraph(attributePaths = {"destination"})
    List<Favorite> findByUser_UserIdOrderByCreatedAtDesc(Integer userId);

    boolean existsByUserAndDestination(User user, Destination destination);

    Optional<Favorite> findByUser_UserIdAndDestination_DestinationId(Integer userId, Integer destinationId);

    void deleteByUser_UserIdAndDestination_DestinationId(Integer userId, Integer destinationId);

    @Modifying
    @Query(value = "INSERT IGNORE INTO favorites (user_id, destination_id, created_at) VALUES (:userId, :destinationId, NOW())", nativeQuery = true)
    int insertFavoriteIfAbsent(@Param("userId") Integer userId, @Param("destinationId") Integer destinationId);
}