package com.guatequeriders.api;

import com.guatequeriders.api.notifications.service.*;
import com.guatequeriders.api.notifications.model.*;
import com.guatequeriders.api.registrations.repository.RouteRegistrationRepository;
import com.guatequeriders.api.eventregistrations.repository.EventRegistrationRepository;
import com.guatequeriders.api.routes.model.Route;
import com.guatequeriders.api.events.model.Event;
import com.guatequeriders.api.users.model.*;
import org.junit.jupiter.api.Test;
import org.springframework.context.ApplicationEventPublisher;
import org.mockito.ArgumentCaptor;
import java.time.*;
import java.util.List;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class AccountNotificationsTest {
    @Test void routeAndEventAnnouncementsUsePreferencesAndTransactionalMessagesReachOnlyTheUser() {
        var preferences = mock(NotificationPreferencesService.class);
        var publisher = mock(ApplicationEventPublisher.class);
        var service = new NotificationService(mock(RouteRegistrationRepository.class), mock(EventRegistrationRepository.class),
                preferences, new NotificationTemplateService(), publisher, "https://club.example");
        User user = new User(1L, "Member", "member@example.test", "unused", Role.USER, LocalDateTime.now());
        user.setMemberNumber("GR-0001");
        Route route = new Route();
        route.setTitle("<script>alert(1)</script>");
        route.setDate(LocalDate.now().plusDays(2));
        route.setMeetingTime(LocalTime.of(9, 0));
        route.setDepartureTime(LocalTime.of(10, 0));
        route.setOrigin("Origen");
        route.setDestination("Destino");
        Event event = new Event();
        event.setTitle("Evento");
        event.setDate(LocalDate.now().plusDays(2));
        event.setStartTime(LocalTime.of(10, 0));
        event.setLocation("Lugar");
        when(preferences.usersEnabledFor(NotificationCategory.ROUTES)).thenReturn(List.of(user));
        when(preferences.usersEnabledFor(NotificationCategory.EVENTS)).thenReturn(List.of());
        when(preferences.tokenFor(user, NotificationCategory.ROUTES)).thenReturn("unsubscribe-test");
        service.notifyRoutePublished(route);
        service.notifyEventPublished(event);
        var captured = ArgumentCaptor.forClass(EmailNotification.class);
        verify(publisher).publishEvent(captured.capture());
        assertEquals(List.of(user.getEmail()), captured.getValue().recipients());
        assertFalse(captured.getValue().htmlBody().contains("<script>"));
        assertTrue(captured.getValue().htmlBody().contains("/unsubscribe?category=ROUTES"));
        reset(publisher);
        service.notifyWelcome(user);
        service.notifyMembershipActivated(user);
        service.notifyRouteRegistration(route, user);
        service.notifyRouteUnregistration(route, user);
        service.notifyEventRegistration(event, user);
        service.notifyEventUnregistration(event, user);
        verify(publisher, times(6)).publishEvent(captured.capture());
        assertTrue(captured.getAllValues().stream().allMatch(e -> e.recipients().equals(List.of(user.getEmail()))));
        verify(preferences).usersEnabledFor(NotificationCategory.ROUTES);
        verify(preferences).usersEnabledFor(NotificationCategory.EVENTS);
        verify(preferences, never()).usersEnabledFor(NotificationCategory.MERCH);
    }
}
