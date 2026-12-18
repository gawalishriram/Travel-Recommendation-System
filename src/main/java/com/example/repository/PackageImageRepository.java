package com.example.repository;

import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import com.example.model.PackageImage;

@Repository
public interface PackageImageRepository extends JpaRepository<PackageImage, Integer> {

    List<PackageImage> findByTravelPackage_PackageIdOrderByDisplayOrderAscImageIdAsc(Integer packageId);

    List<PackageImage> findByTravelPackage_PackageIdInOrderByTravelPackage_PackageIdAscDisplayOrderAscImageIdAsc(
            List<Integer> packageIds);

    void deleteByTravelPackage_PackageId(Integer packageId);
}
