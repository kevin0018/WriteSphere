package com.writesphere.writesphere.notification.infrastructure;

import java.util.List;
import java.util.UUID;

import com.writesphere.writesphere.notification.application.PublicationNotifications;
import com.writesphere.writesphere.user.infrastructure.SessionAccount;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/notifications")
public class NotificationsController {
    private final PublicationNotifications notifications;

    public NotificationsController(PublicationNotifications notifications) {
        this.notifications = notifications;
    }

    @GetMapping
    List<PublicationNotifications.Notice> list(@AuthenticationPrincipal SessionAccount reader) {
        return notifications.list(reader.id());
    }

    @PutMapping("/{id}/read")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void read(@AuthenticationPrincipal SessionAccount reader, @PathVariable UUID id) {
        notifications.markRead(reader.id(), id);
    }
}
