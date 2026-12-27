package com.writesphere.writesphere.engagement.infrastructure;

import java.util.List;
import java.util.UUID;

import com.writesphere.writesphere.engagement.application.Comments;
import com.writesphere.writesphere.user.infrastructure.SessionAccount;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api")
public class CommentsController {
    private final Comments comments;

    public CommentsController(Comments comments) {
        this.comments = comments;
    }

    record CommentBody(@NotBlank @Size(max = 2000) @Pattern(regexp = "[^\\x00]*") String body) {}

    @GetMapping("/public/works/{work}/comments")
    List<Comments.Comment> comments(@PathVariable UUID work) {
        return comments.list(work);
    }

    @PostMapping("/works/{work}/comments")
    @ResponseStatus(HttpStatus.CREATED)
    Comments.Comment post(@AuthenticationPrincipal SessionAccount reader, @PathVariable UUID work,
                          @Valid @RequestBody CommentBody request) {
        return comments.post(work, reader.id(), reader.penName(), request.body());
    }

    @DeleteMapping("/works/{work}/comments/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void remove(@AuthenticationPrincipal SessionAccount reader, @PathVariable UUID work, @PathVariable UUID id) {
        comments.remove(work, reader.id(), id);
    }
}
