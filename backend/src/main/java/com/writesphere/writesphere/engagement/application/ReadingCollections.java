package com.writesphere.writesphere.engagement.application;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import com.writesphere.writesphere.post.application.PublishedWorks;
import com.writesphere.writesphere.shared.application.ApplicationProblem;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ReadingCollections {
    public record Entry(UUID id, String name, boolean shared) {}
    public record Selection(UUID id, String name, UUID ownerId, String penName, List<PublishedWorks.Summary> works) {}
    public record Curator(UUID id, String name, UUID ownerId, String penName) {}

    public interface Store {
        List<Entry> list(UUID owner);
        void insert(UUID owner, Entry entry);
        boolean update(UUID owner, Entry entry);
        boolean delete(UUID owner, UUID id);
        Optional<Curator> findShared(UUID id);
        boolean lockOwned(UUID owner, UUID id);
        List<PublishedWorks.Summary> works(UUID id);
        boolean addPublished(UUID id, UUID work);
        void remove(UUID id, UUID work);
    }

    private final Store store;

    public ReadingCollections(Store store) {
        this.store = store;
    }

    public List<Entry> list(UUID owner) {
        return store.list(owner);
    }

    public Entry create(UUID owner, String name) {
        var entry = new Entry(UUID.randomUUID(), name.strip(), false);
        store.insert(owner, entry);
        return entry;
    }

    public void edit(UUID owner, UUID id, String name, boolean shared) {
        if (!store.update(owner, new Entry(id, name.strip(), shared))) throw missing();
    }

    public void delete(UUID owner, UUID id) {
        if (!store.delete(owner, id)) throw missing();
    }

    @Transactional
    public Selection shared(UUID id) {
        var entry = store.findShared(id).orElseThrow(ReadingCollections::missing);
        return new Selection(id, entry.name(), entry.ownerId(), entry.penName(), store.works(id));
    }

    @Transactional
    public List<PublishedWorks.Summary> items(UUID owner, UUID id) {
        if (!store.lockOwned(owner, id)) throw missing();
        return store.works(id);
    }

    @Transactional
    public void add(UUID owner, UUID id, UUID work) {
        if (!store.lockOwned(owner, id)) throw missing();
        if (!store.addPublished(id, work)) {
            throw new ApplicationProblem(ApplicationProblem.Kind.NOT_FOUND, "work_not_found");
        }
    }

    @Transactional
    public void remove(UUID owner, UUID id, UUID work) {
        if (!store.lockOwned(owner, id)) throw missing();
        store.remove(id, work);
    }

    private static ApplicationProblem missing() {
        return new ApplicationProblem(ApplicationProblem.Kind.NOT_FOUND, "collection_not_found");
    }
}
