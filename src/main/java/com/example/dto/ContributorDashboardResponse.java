package com.example.dto;

import java.util.List;

public class ContributorDashboardResponse {

    private long totalDestinations;
    private long approvedDestinations;
    private long pendingDestinations;
    private long rejectedDestinations;

    private long totalPackages;
    private long approvedPackages;
    private long pendingPackages;
    private long rejectedPackages;

    private long totalVideos;
    private long approvedVideos;
    private long pendingVideos;
    private long rejectedVideos;

    private List<DestinationDTO> destinations;
    private List<TravelPackageDTO> packages;
    private List<DestinationVideoDTO> videos;
    private List<ReviewDTO> recentReviews;

    public long getTotalDestinations() {
        return totalDestinations;
    }

    public void setTotalDestinations(long totalDestinations) {
        this.totalDestinations = totalDestinations;
    }

    public long getApprovedDestinations() {
        return approvedDestinations;
    }

    public void setApprovedDestinations(long approvedDestinations) {
        this.approvedDestinations = approvedDestinations;
    }

    public long getPendingDestinations() {
        return pendingDestinations;
    }

    public void setPendingDestinations(long pendingDestinations) {
        this.pendingDestinations = pendingDestinations;
    }

    public long getRejectedDestinations() {
        return rejectedDestinations;
    }

    public void setRejectedDestinations(long rejectedDestinations) {
        this.rejectedDestinations = rejectedDestinations;
    }

    public long getTotalPackages() {
        return totalPackages;
    }

    public void setTotalPackages(long totalPackages) {
        this.totalPackages = totalPackages;
    }

    public long getApprovedPackages() {
        return approvedPackages;
    }

    public void setApprovedPackages(long approvedPackages) {
        this.approvedPackages = approvedPackages;
    }

    public long getPendingPackages() {
        return pendingPackages;
    }

    public void setPendingPackages(long pendingPackages) {
        this.pendingPackages = pendingPackages;
    }

    public long getRejectedPackages() {
        return rejectedPackages;
    }

    public void setRejectedPackages(long rejectedPackages) {
        this.rejectedPackages = rejectedPackages;
    }

    public List<DestinationDTO> getDestinations() {
        return destinations;
    }

    public void setDestinations(List<DestinationDTO> destinations) {
        this.destinations = destinations;
    }

    public List<TravelPackageDTO> getPackages() {
        return packages;
    }

    public void setPackages(List<TravelPackageDTO> packages) {
        this.packages = packages;
    }

    public long getTotalVideos() {
        return totalVideos;
    }

    public void setTotalVideos(long totalVideos) {
        this.totalVideos = totalVideos;
    }

    public long getApprovedVideos() {
        return approvedVideos;
    }

    public void setApprovedVideos(long approvedVideos) {
        this.approvedVideos = approvedVideos;
    }

    public long getPendingVideos() {
        return pendingVideos;
    }

    public void setPendingVideos(long pendingVideos) {
        this.pendingVideos = pendingVideos;
    }

    public long getRejectedVideos() {
        return rejectedVideos;
    }

    public void setRejectedVideos(long rejectedVideos) {
        this.rejectedVideos = rejectedVideos;
    }

    public List<DestinationVideoDTO> getVideos() {
        return videos;
    }

    public void setVideos(List<DestinationVideoDTO> videos) {
        this.videos = videos;
    }

    public List<ReviewDTO> getRecentReviews() {
        return recentReviews;
    }

    public void setRecentReviews(List<ReviewDTO> recentReviews) {
        this.recentReviews = recentReviews;
    }
}
