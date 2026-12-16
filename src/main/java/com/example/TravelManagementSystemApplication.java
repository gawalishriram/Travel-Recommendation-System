package com.example;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableScheduling;

@SpringBootApplication
@EnableScheduling
public class TravelManagementSystemApplication {

	public static void main(String[] args) {
		SpringApplication.run(TravelManagementSystemApplication.class, args);
	}

}
