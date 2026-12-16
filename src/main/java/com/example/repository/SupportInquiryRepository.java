package com.example.repository;

import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;

import com.example.model.SupportInquiry;

public interface SupportInquiryRepository extends JpaRepository<SupportInquiry, Integer> {

    List<SupportInquiry> findAllByOrderByCreatedAtDesc();
}
