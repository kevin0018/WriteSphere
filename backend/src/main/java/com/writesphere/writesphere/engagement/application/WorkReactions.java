package com.writesphere.writesphere.engagement.application;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import com.writesphere.writesphere.post.application.PublishedWorks;
import com.writesphere.writesphere.shared.application.ApplicationProblem;
import org.springframework.stereotype.Service;

@Service
public class WorkReactions {
    public enum Kind { LIKE, REPOST }
    public record ReactionStatus(boolean active) {}

    public interface Store {
        List<PublishedWorks.Summary> list(Kind kind, UUID account);
        Optional<ReactionStatus> status(Kind kind, UUID account, UUID work);
        boolean addPublished(Kind kind, UUID account, UUID work);
        void remove(Kind kind, UUID account, UUID work);
    }

    private final Store store;

    public WorkReactions(Store store) {
        this.store = store;
    }

    public List<PublishedWorks.Summary> list(Kind kind, UUID account) {
        return store.list(kind, account);
    }

    public ReactionStatus status(Kind kind, UUID account, UUID work) {
        return store.status(kind, account, work).orElseThrow(WorkReactions::missing);
    }

    public void add(Kind kind, UUID account, UUID work) {
        if (!store.addPublished(kind, account, work)) throw missing();
    }

    public void remove(Kind kind, UUID account, UUID work) {
        store.remove(kind, account, work);
    }

    private static ApplicationProblem missing() {
        return new ApplicationProblem(ApplicationProblem.Kind.NOT_FOUND, "work_not_found");
    }
}
