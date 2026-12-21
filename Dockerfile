# Build stage
FROM eclipse-temurin:21-jdk-alpine AS builder
WORKDIR /app
COPY .mvn/ .mvn
COPY mvnw pom.xml ./
# Convert CRLF to LF in case of Windows line endings and make executable
RUN sed -i 's/\r$//' mvnw && chmod +x mvnw
# Download dependencies first (cache step)
RUN ./mvnw dependency:go-offline || true

# Copy the rest of the source code and build
COPY src ./src
RUN ./mvnw clean package -DskipTests

# Run stage
FROM eclipse-temurin:21-jre-alpine
WORKDIR /app
COPY --from=builder /app/target/*.jar app.jar

# Copy tracked seed uploads and ensure all upload subdirectories exist
COPY uploads ./uploads
RUN mkdir -p /app/uploads/destinations /app/uploads/packages /app/uploads/profiles /app/uploads/reviews /app/uploads/videos /app/uploads/video-thumbnails \
    && chmod -R 777 /app/uploads

EXPOSE 8080
ENTRYPOINT ["java", "-XX:MaxRAMPercentage=75.0", "-jar", "app.jar"]
