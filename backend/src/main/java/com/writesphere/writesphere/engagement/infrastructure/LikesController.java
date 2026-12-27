package com.writesphere.writesphere.engagement.infrastructure;

import java.util.List;
import java.util.UUID;

import com.writesphere.writesphere.engagement.application.WorkReactions;
import com.writesphere.writesphere.post.application.PublishedWorks;
import com.writesphere.writesphere.user.infrastructure.SessionAccount;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import static com.writesphere.writesphere.engagement.application.WorkReactions.Kind.LIKE;

@RestController
@RequestMapping("/api/likes")
public class LikesController {
    private final WorkReactions reactions;

    public LikesController(WorkReactions reactions) {
        this.reactions = reactions;
    }

    @GetMapping
    List<PublishedWorks.Summary> likes(@AuthenticationPrincipal SessionAccount reader) {
        return reactions.list(LIKE, reader.id());
    }

    @GetMapping("/{id}")
    WorkReactions.ReactionStatus status(@AuthenticationPrincipal SessionAccount reader, @PathVariable UUID id) {
        return reactions.status(LIKE, reader.id(), id);
    }

    @PutMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void like(@AuthenticationPrincipal SessionAccount reader, @PathVariable UUID id) {
        reactions.add(LIKE, reader.id(), id);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void unlike(@AuthenticationPrincipal SessionAccount reader, @PathVariable UUID id) {
        reactions.remove(LIKE, reader.id(), id);
    }
}
