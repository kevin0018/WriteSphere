package com.writesphere.writesphere.notification.application;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

import com.writesphere.writesphere.post.application.WorkCommands;
import com.writesphere.writesphere.shared.application.ApplicationProblem;
import org.springframework.stereotype.Service;

@Service
public class PublicationNotifications implements WorkCommands.Publications {
    public record Notice(UUID id, UUID workId, String title, UUID authorId, String penName,
                         Instant publishedAt, boolean read) {}

    public interface Store {
        void notifyFollowers(UUID authorId, UUID workId);
        List<Notice> list(UUID recipient);
        boolean markRead(UUID recipient, UUID id);
    }

    private final Store store;

    public PublicationNotifications(Store store) {
        this.store = store;
    }

    @Override
    public void firstPublished(UUID authorId, UUID workId) {
        store.notifyFollowers(authorId, workId);
    }

    public List<Notice> list(UUID recipient) {
        return store.list(recipient);
    }

    public void markRead(UUID recipient, UUID id) {
        if (!store.markRead(recipient, id)) {
            throw new ApplicationProblem(ApplicationProblem.Kind.NOT_FOUND, "notification_not_found");
        }
    }
}
