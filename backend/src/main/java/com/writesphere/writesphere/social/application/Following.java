package com.writesphere.writesphere.social.application;

import java.util.List;
import java.util.UUID;

import com.writesphere.writesphere.post.application.PublishedWorks;
import com.writesphere.writesphere.shared.application.ApplicationProblem;
import org.springframework.stereotype.Service;

@Service
public class Following {
    public record Author(UUID id, String penName) {}

    public interface Store {
        List<Author> authors(UUID reader);
        List<PublishedWorks.Summary> latest(UUID reader);
        boolean contains(UUID reader, UUID author);
        boolean add(UUID reader, UUID author);
        void remove(UUID reader, UUID author);
    }

    private final Store store;

    public Following(Store store) {
        this.store = store;
    }

    public List<Author> authors(UUID reader) {
        return store.authors(reader);
    }

    public List<PublishedWorks.Summary> latest(UUID reader) {
        return store.latest(reader);
    }

    public boolean contains(UUID reader, UUID author) {
        return store.contains(reader, author);
    }

    public void follow(UUID reader, UUID author) {
        if (reader.equals(author)) throw new ApplicationProblem(ApplicationProblem.Kind.INVALID, "self_follow");
        if (!store.add(reader, author)) {
            throw new ApplicationProblem(ApplicationProblem.Kind.NOT_FOUND, "author_not_found");
        }
    }

    public void unfollow(UUID reader, UUID author) {
        store.remove(reader, author);
    }
}
