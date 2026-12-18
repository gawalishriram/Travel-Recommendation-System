package com.example.repository;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import com.example.model.PackageDeparture;

import jakarta.persistence.LockModeType;

@Repository
public interface PackageDepartureRepository extends JpaRepository<PackageDeparture, Integer> {

    List<PackageDeparture> findByTravelPackage_PackageIdOrderByDepartureDateAsc(Integer packageId);

    List<PackageDeparture> findByTravelPackage_PackageIdInOrderByTravelPackage_PackageIdAscDepartureDateAsc(
            List<Integer> packageIds);

    List<PackageDeparture> findByTravelPackage_PackageIdAndActiveTrueAndDepartureDateGreaterThanEqualOrderByDepartureDateAsc(
            Integer packageId, LocalDate fromDate);

    List<PackageDeparture> findByTravelPackage_PackageIdInAndActiveTrueAndDepartureDateGreaterThanEqualOrderByTravelPackage_PackageIdAscDepartureDateAsc(
            List<Integer> packageIds, LocalDate fromDate);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT d FROM PackageDeparture d WHERE d.departureId = :departureId")
    Optional<PackageDeparture> findByIdForUpdate(@Param("departureId") Integer departureId);

    @Modifying
    @Query("UPDATE PackageDeparture d SET d.availableSeats = d.availableSeats - :seats " +
           "WHERE d.departureId = :departureId AND d.active = true AND d.availableSeats >= :seats")
    int reserveSeatsAtomically(@Param("departureId") Integer departureId, @Param("seats") int seats);

    @Modifying
    @Query("UPDATE PackageDeparture d SET d.availableSeats = " +
           "CASE WHEN (d.availableSeats + :seats) > d.totalCapacity THEN d.totalCapacity ELSE (d.availableSeats + :seats) END " +
           "WHERE d.departureId = :departureId")
    int releaseSeatsAtomically(@Param("departureId") Integer departureId, @Param("seats") int seats);
}
