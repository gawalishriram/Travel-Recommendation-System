package com.example.repository;

import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import com.example.model.BookingTraveler;

@Repository
public interface BookingTravelerRepository extends JpaRepository<BookingTraveler, Integer> {

    List<BookingTraveler> findByBooking_BookingId(Integer bookingId);

    List<BookingTraveler> findByBooking_BookingIdIn(List<Integer> bookingIds);
}
