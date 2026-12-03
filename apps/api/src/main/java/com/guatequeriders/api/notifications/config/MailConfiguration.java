package com.guatequeriders.api.notifications.config;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.JavaMailSenderImpl;

import java.util.Properties;

@Configuration
@ConditionalOnProperty(name = "app.mail.enabled", havingValue = "true")
public class MailConfiguration {

    @Bean
    public JavaMailSender javaMailSender(
            @Value("${MAIL_HOST:smtp.mail.ovh.net}") String host,
            @Value("${MAIL_PORT:465}") int port,
            @Value("${MAIL_USERNAME:}") String username,
            @Value("${MAIL_PASSWORD:}") String password,
            @Value("${MAIL_SMTP_AUTH:true}") boolean smtpAuth,
            @Value("${MAIL_STARTTLS:false}") boolean startTls,
            @Value("${MAIL_SSL:true}") boolean ssl,
            @Value("${MAIL_CONNECTION_TIMEOUT:5000}") int connectionTimeout,
            @Value("${MAIL_TIMEOUT:5000}") int timeout,
            @Value("${MAIL_WRITE_TIMEOUT:5000}") int writeTimeout,
            @Value("${app.environment:production}") String environment) {

        if ("production".equals(environment) && (!smtpAuth || (!ssl && !startTls)
                || username.isBlank() || password.isBlank())) {
            throw new IllegalArgumentException("Production SMTP requires TLS and environment credentials");
        }

        JavaMailSenderImpl sender = new JavaMailSenderImpl();
        sender.setHost(host);
        sender.setPort(port);

        if (username != null && !username.isBlank()) {
            sender.setUsername(username);
        }
        if (password != null && !password.isBlank()) {
            sender.setPassword(password);
        }

        Properties properties = sender.getJavaMailProperties();
        properties.put("mail.smtp.auth", Boolean.toString(smtpAuth));
        properties.put("mail.smtp.starttls.enable", Boolean.toString(startTls));
        properties.put("mail.smtp.starttls.required", Boolean.toString(startTls));
        properties.put("mail.smtp.ssl.enable", Boolean.toString(ssl));
        properties.put("mail.smtp.ssl.checkserveridentity", "true");
        properties.put("mail.smtp.ssl.protocols", "TLSv1.2 TLSv1.3");
        if (ssl && startTls) {
            throw new IllegalArgumentException("MAIL_SSL and MAIL_STARTTLS cannot both be enabled");
        }
        properties.put("mail.smtp.connectiontimeout", Integer.toString(connectionTimeout));
        properties.put("mail.smtp.timeout", Integer.toString(timeout));
        properties.put("mail.smtp.writetimeout", Integer.toString(writeTimeout));

        return sender;
    }
}
