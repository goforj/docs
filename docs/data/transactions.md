---
title: Transactions
description: Delete a blog post and its comments in one database transaction.
---

# Transactions

When a blog author deletes a post, its comments should disappear too. A transaction makes the two deletes one change. If either delete fails, the database keeps both the post and its comments.

## Delete a Post and Its Comments {#repository-transaction-helper}

Start with the [posts and comments tables](/data/migrations#add-comments-to-posts) and the [post repository](/data/repositories#generate-a-repository). Generate the comment model in the same package.

```bash
forj make:model comments --package posts
```

Add `internal/posts/delete.go`. Delete the comments first because their foreign key points to the post.

<!-- go-example: illustrative-fragment -->
```go
package posts

import (
	"context"

	"gorm.io/gorm"
)

// DeleteWithComments removes the post and its replies together.
func (r *PostRepo) DeleteWithComments(ctx context.Context, postID int) error {
	db, err := r.Builder(ctx)
	if err != nil {
		return err
	}
	return db.Transaction(func(tx *gorm.DB) error {
		if err := tx.Where("post_id = ?", postID).Delete(&Comment{}).Error; err != nil {
			return err
		}
		result := tx.Where("id = ?", postID).Delete(&Post{})
		if result.Error != nil {
			return result.Error
		}
		if result.RowsAffected == 0 {
			return gorm.ErrRecordNotFound
		}
		return nil
	})
}
```

Both deletes use `tx`. Returning `nil` commits them. Returning an error rolls them back.

<span id="common-mistakes"></span>
<span id="service-boundary"></span>

## Verify Rollback

In a test database, create a post with two comments. Call `DeleteWithComments` and check that all three rows are gone. Repeat with a database constraint or trigger that rejects the post deletion. The call should return an error, and both comments should still be there. See [Integration Tests](/testing/integration-tests) for isolated database setup.

## Side Effects

<span id="cache-and-transactions"></span>
<span id="storage-and-transactions"></span>

After the transaction commits, invalidate the cached post list. A database rollback cannot undo an email, queue message, or file deletion.

If every deleted post must trigger a notification, record the notification in an outbox table inside the same transaction. A worker delivers pending notifications and marks them sent. Make delivery safe to retry in case the worker stops between those steps.
