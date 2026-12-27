package com.writesphere.writesphere.engagement.infrastructure;

import java.util.List;
import java.util.UUID;

import com.writesphere.writesphere.engagement.application.WorkReactions;
import com.writesphere.writesphere.post.application.PublishedWorks;
import com.writesphere.writesphere.user.infrastructure.SessionAccount;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import static com.writesphere.writesphere.engagement.application.WorkReactions.Kind.REPOST;

@RestController
@RequestMapping("/api")
public class RepostsController {
    private final WorkReactions reactions;

    public RepostsController(WorkReactions reactions) {
        this.reactions = reactions;
    }

    record MyReposts(UUID accountId, List<PublishedWorks.Summary> works) {}

    @GetMapping("/public/authors/{id}/reposts")
    List<PublishedWorks.Summary> reposts(@PathVariable UUID id) {
        return reactions.list(REPOST, id);
    }

    @GetMapping("/reposts")
    MyReposts mine(@AuthenticationPrincipal SessionAccount reader) {
        return new MyReposts(reader.id(), reactions.list(REPOST, reader.id()));
    }

    @GetMapping("/reposts/{id}")
    WorkReactions.ReactionStatus status(@AuthenticationPrincipal SessionAccount reader, @PathVariable UUID id) {
        return reactions.status(REPOST, reader.id(), id);
    }

    @PutMapping("/reposts/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void repost(@AuthenticationPrincipal SessionAccount reader, @PathVariable UUID id) {
        reactions.add(REPOST, reader.id(), id);
    }

    @DeleteMapping("/reposts/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void undoRepost(@AuthenticationPrincipal SessionAccount reader, @PathVariable UUID id) {
        reactions.remove(REPOST, reader.id(), id);
    }
}
