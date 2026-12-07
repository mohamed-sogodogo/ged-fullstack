package fr.sogodogo.ged.mail;

import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties("ged.mail")
record MailProperties(String from) {}
