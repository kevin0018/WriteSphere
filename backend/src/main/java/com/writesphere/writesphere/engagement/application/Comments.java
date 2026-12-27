package com.writesphere.writesphere.engagement.application;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

import com.writesphere.writesphere.shared.application.ApplicationProblem;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional
public class Comments {
    public record Comment(UUID id, UUID authorId, String penName, String body, Instant createdAt) {}

    public interface Store {
        boolean lockPublished(UUID work);
        List<Comment> list(UUID work);
        Comment post(UUID work, UUID author, String penName, String body);
        boolean remove(UUID work, UUID author, UUID id);
    }

    private final Store store;

    public Comments(Store store) {
        this.store = store;
    }

    public List<Comment> list(UUID work) {
        requirePublished(work);
        return store.list(work);
    }

    public Comment post(UUID work, UUID author, String penName, String body) {
        requirePublished(work);
        return store.post(work, author, penName, body.strip());
    }

    public void remove(UUID work, UUID author, UUID id) {
        requirePublished(work);
        if (!store.remove(work, author, id)) {
            throw new ApplicationProblem(ApplicationProblem.Kind.NOT_FOUND, "comment_not_found");
        }
    }

    private void requirePublished(UUID work) {
        if (!store.lockPublished(work)) {
            throw new ApplicationProblem(ApplicationProblem.Kind.NOT_FOUND, "work_not_found");
        }
    }
}
