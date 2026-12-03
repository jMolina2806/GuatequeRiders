package com.guatequeriders.api;

import com.guatequeriders.api.notifications.config.MailConfiguration;
import com.guatequeriders.api.notifications.model.EmailNotification;
import com.guatequeriders.api.notifications.service.EmailService;
import jakarta.mail.Session;
import jakarta.mail.internet.MimeMessage;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.JavaMailSenderImpl;
import java.util.*;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class AccountMailTest {
    @Test void ovhUsesImplicitTlsWithCertificateValidation() {
        JavaMailSenderImpl sender = (JavaMailSenderImpl) new MailConfiguration().javaMailSender(
                "smtp.mail.ovh.net", 465, "info@guatequeriders.es", "test-placeholder", true, false, true,
                5000, 5000, 5000, "production");
        assertEquals(465, sender.getPort());
        assertEquals("smtp.mail.ovh.net", sender.getHost());
        assertEquals("true", sender.getJavaMailProperties().getProperty("mail.smtp.ssl.enable"));
        assertEquals("true", sender.getJavaMailProperties().getProperty("mail.smtp.ssl.checkserveridentity"));
        assertEquals("false", sender.getJavaMailProperties().getProperty("mail.smtp.starttls.enable"));
        assertThrows(IllegalArgumentException.class, () -> new MailConfiguration().javaMailSender(
                "host", 465, "user", "password", true, true, true, 1, 1, 1, "production"));
        assertThrows(IllegalArgumentException.class, () -> new MailConfiguration().javaMailSender(
                "host", 25, "user", "password", true, false, false, 1, 1, 1, "production"));
        assertThrows(IllegalArgumentException.class, () -> new MailConfiguration().javaMailSender(
                "host", 465, "", "", true, false, true, 1, 1, 1, "production"));
    }

    @Test void deliveryUsesMockTransportAndNeverExposesOtherRecipients() throws Exception {
        JavaMailSender sender = mock(JavaMailSender.class);
        when(sender.createMimeMessage()).thenAnswer(invocation -> new MimeMessage(Session.getInstance(new Properties())));
        new EmailService(sender, true, "info@guatequeriders.es").send(new EmailNotification(
                List.of("a@example.test", "b@example.test", "a@example.test"), "Verificación", "<p>Mensaje</p>"));
        var messages = ArgumentCaptor.forClass(MimeMessage.class);
        verify(sender, times(2)).send(messages.capture());
        for (MimeMessage message : messages.getAllValues()) {
            assertEquals(1, message.getAllRecipients().length);
            assertEquals("info@guatequeriders.es", message.getFrom()[0].toString());
        }
        reset(sender);
        new EmailService(sender, false, "info@guatequeriders.es").send(new EmailNotification(List.of("a@example.test"), "Disabled", ""));
        verifyNoInteractions(sender);
    }
}
