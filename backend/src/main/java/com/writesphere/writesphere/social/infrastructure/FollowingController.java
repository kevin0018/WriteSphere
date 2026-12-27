package com.writesphere.writesphere.social.infrastructure;

import java.util.List;
import java.util.UUID;

import com.writesphere.writesphere.post.application.PublishedWorks;
import com.writesphere.writesphere.social.application.Following;
import com.writesphere.writesphere.user.infrastructure.SessionAccount;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/following")
public class FollowingController {
    private final Following following;

    public FollowingController(Following following) {
        this.following = following;
    }

    record FollowStatus(boolean active) {}

    @GetMapping
    List<Following.Author> authors(@AuthenticationPrincipal SessionAccount reader) {
        return following.authors(reader.id());
    }

    @GetMapping("/latest")
    List<PublishedWorks.Summary> latest(@AuthenticationPrincipal SessionAccount reader) {
        return following.latest(reader.id());
    }

    @GetMapping("/{id}")
    FollowStatus status(@AuthenticationPrincipal SessionAccount reader, @PathVariable UUID id) {
        return new FollowStatus(following.contains(reader.id(), id));
    }

    @PutMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void follow(@AuthenticationPrincipal SessionAccount reader, @PathVariable UUID id) {
        following.follow(reader.id(), id);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void unfollow(@AuthenticationPrincipal SessionAccount reader, @PathVariable UUID id) {
        following.unfollow(reader.id(), id);
    }
}
