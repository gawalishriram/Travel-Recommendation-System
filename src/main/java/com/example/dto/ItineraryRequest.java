package com.example.dto;

import java.time.LocalDate;
import java.util.List;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public class ItineraryRequest {

    @NotBlank(message = "Trip title is required")
    @Size(max = 160, message = "Title must not exceed 160 characters")
    private String title;

    private LocalDate startDate;
    private LocalDate endDate;

    @Size(max = 3000, message = "Notes must not exceed 3000 characters")
    private String notes;

    private Boolean isPublic = Boolean.FALSE;

    @Valid
    @Size(max = 20, message = "A trip can include at most 20 destinations")
    private List<StopRequest> stops;

    public static class StopRequest {
        @NotNull(message = "Destination ID is required")
        private Integer destinationId;
        private LocalDate visitDate;
        @Size(max = 500, message = "Stop notes must not exceed 500 characters")
        private String notes;

        public Integer getDestinationId() {
            return destinationId;
        }

        public void setDestinationId(Integer destinationId) {
            this.destinationId = destinationId;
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
    }

    public String getTitle() {
        return title;
    }

    public void setTitle(String title) {
        this.title = title;
    }

    public LocalDate getStartDate() {
        return startDate;
    }

    public void setStartDate(LocalDate startDate) {
        this.startDate = startDate;
    }

    public LocalDate getEndDate() {
        return endDate;
    }

    public void setEndDate(LocalDate endDate) {
        this.endDate = endDate;
    }

    public String getNotes() {
        return notes;
    }

    public void setNotes(String notes) {
        this.notes = notes;
    }

    public Boolean getIsPublic() {
        return isPublic;
    }

    public void setIsPublic(Boolean isPublic) {
        this.isPublic = isPublic;
    }

    public List<StopRequest> getStops() {
        return stops;
    }

    public void setStops(List<StopRequest> stops) {
        this.stops = stops;
    }
}
