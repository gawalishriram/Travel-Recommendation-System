package com.example.model;

import java.time.LocalDate;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;

@Entity
@Table(
    name = "itinerary_destinations",
    indexes = {
        @Index(name = "idx_itin_dest_order", columnList = "itinerary_id,visit_order")
    }
)
public class ItineraryDestination {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "item_id")
    private Integer itemId;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "itinerary_id", nullable = false)
    private TravelItinerary itinerary;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "destination_id", nullable = false)
    private Destination destination;

    @Column(name = "visit_order", nullable = false)
    private Integer visitOrder;

    @Column(name = "visit_date")
    private LocalDate visitDate;

    @Column(name = "notes", length = 500)
    private String notes;

    @Column(name = "leg_distance_km")
    private Double legDistanceKm;

    @Column(name = "leg_duration_minutes")
    private Integer legDurationMinutes;

    public Integer getItemId() {
        return itemId;
    }

    public void setItemId(Integer itemId) {
        this.itemId = itemId;
    }

    public TravelItinerary getItinerary() {
        return itinerary;
    }

    public void setItinerary(TravelItinerary itinerary) {
        this.itinerary = itinerary;
    }

    public Destination getDestination() {
        return destination;
    }

    public void setDestination(Destination destination) {
        this.destination = destination;
    }

    public Integer getVisitOrder() {
        return visitOrder;
    }

    public void setVisitOrder(Integer visitOrder) {
        this.visitOrder = visitOrder;
    }

    public LocalDate getVisitDate() {
        return visitDate;
    }

    public void setVisitDate(LocalDate visitDate) {
        this.visitDate = visitDate;
    }

    public String getNotes() {
        return notes;
    }

    public void setNotes(String notes) {
        this.notes = notes;
    }

    public Double getLegDistanceKm() {
        return legDistanceKm;
    }

    public void setLegDistanceKm(Double legDistanceKm) {
        this.legDistanceKm = legDistanceKm;
    }

    public Integer getLegDurationMinutes() {
        return legDurationMinutes;
    }

    public void setLegDurationMinutes(Integer legDurationMinutes) {
        this.legDurationMinutes = legDurationMinutes;
    }
}
