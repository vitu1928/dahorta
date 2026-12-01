FROM maven:3.9.9-eclipse-temurin-17 AS build

WORKDIR /workspace
COPY pom.xml .
COPY src ./src
RUN mvn -B -DskipTests package

FROM mysql:8.0

RUN microdnf install -y curl java-17-openjdk-headless \
    && microdnf clean all

WORKDIR /app
COPY --from=build /workspace/target/dahorta-api-0.0.1-SNAPSHOT.jar /app/dahorta-api.jar
COPY data/demo-seed.sql /app/demo-seed.sql
COPY data/demo-orders-seed.sql /app/demo-orders-seed.sql
COPY docker/start-dahorta.sh /usr/local/bin/start-dahorta
RUN chmod 0755 /usr/local/bin/start-dahorta

CMD ["/usr/local/bin/start-dahorta"]
