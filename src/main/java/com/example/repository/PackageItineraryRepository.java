package com.example.repository;

import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import com.example.model.PackageItinerary;

@Repository
public interface PackageItineraryRepository extends JpaRepository<PackageItinerary, Integer> {

    List<PackageItinerary> findByTravelPackage_PackageIdOrderByDayNumberAsc(Integer packageId);

    List<PackageItinerary> findByTravelPackage_PackageIdInOrderByTravelPackage_PackageIdAscDayNumberAsc(
            List<Integer> packageIds);

    void deleteByTravelPackage_PackageId(Integer packageId);
}
