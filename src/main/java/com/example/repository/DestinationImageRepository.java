package com.example.repository;

import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import com.example.model.DestinationImage;

@Repository
public interface DestinationImageRepository extends JpaRepository<DestinationImage, Integer> {

    List<DestinationImage> findByDestination_DestinationIdOrderByDisplayOrderAscImageIdAsc(Integer destinationId);

    void deleteByDestination_DestinationId(Integer destinationId);
}
