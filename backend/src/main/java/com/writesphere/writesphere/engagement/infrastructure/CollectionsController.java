package com.writesphere.writesphere.engagement.infrastructure;

import java.util.List;
import java.util.UUID;

import com.writesphere.writesphere.engagement.application.ReadingCollections;
import com.writesphere.writesphere.post.application.PublishedWorks;
import com.writesphere.writesphere.user.infrastructure.SessionAccount;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api")
public class CollectionsController {
    private final ReadingCollections collections;

    public CollectionsController(ReadingCollections collections) {
        this.collections = collections;
    }

    record CollectionName(@NotBlank @Size(max = 80) @Pattern(regexp = "[^\\x00]*") String name) {}
    record CollectionEdit(@NotBlank @Size(max = 80) @Pattern(regexp = "[^\\x00]*") String name,
                          @NotNull Boolean shared) {}

    @GetMapping("/public/collections/{id}")
    ReadingCollections.Selection shared(@PathVariable UUID id) {
        return collections.shared(id);
    }

    @GetMapping("/collections")
    List<ReadingCollections.Entry> list(@AuthenticationPrincipal SessionAccount owner) {
        return collections.list(owner.id());
    }

    @PostMapping("/collections")
    @ResponseStatus(HttpStatus.CREATED)
    ReadingCollections.Entry create(@AuthenticationPrincipal SessionAccount owner,
                                    @Valid @RequestBody CollectionName request) {
        return collections.create(owner.id(), request.name());
    }

    @PutMapping("/collections/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void edit(@AuthenticationPrincipal SessionAccount owner, @PathVariable UUID id,
              @Valid @RequestBody CollectionEdit request) {
        collections.edit(owner.id(), id, request.name(), request.shared());
    }

    @DeleteMapping("/collections/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void delete(@AuthenticationPrincipal SessionAccount owner, @PathVariable UUID id) {
        collections.delete(owner.id(), id);
    }

    @GetMapping("/collections/{id}/works")
    List<PublishedWorks.Summary> items(@AuthenticationPrincipal SessionAccount owner, @PathVariable UUID id) {
        return collections.items(owner.id(), id);
    }

    @PutMapping("/collections/{id}/works/{work}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void add(@AuthenticationPrincipal SessionAccount owner, @PathVariable UUID id, @PathVariable UUID work) {
        collections.add(owner.id(), id, work);
    }

    @DeleteMapping("/collections/{id}/works/{work}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void remove(@AuthenticationPrincipal SessionAccount owner, @PathVariable UUID id, @PathVariable UUID work) {
        collections.remove(owner.id(), id, work);
    }
}
