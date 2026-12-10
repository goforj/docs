---
title: Transactions
description: Delete a blog post and its comments in one database transaction.
---

# Transactions

Delete a blog post and its comments in one transaction. If either delete fails, the database restores the rows it changed.

## Delete a Post and Its Comments {#repository-transaction-helper}

Start with the [posts and comments tables](/data/migrations#add-comments-to-posts) and the [post repository](/data/repositories#generate-a-repository). Generate the comment model in the same package.

```bash
forj make:model comments --package posts
```

Add `internal/posts/delete.go`. Use the transaction handle for both writes.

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
		// Comments must be removed before the post they reference.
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

GORM commits when the callback returns `nil` and rolls back when it returns an error.

<span id="common-mistakes"></span>
<span id="service-boundary"></span>

## Verify Rollback

In a test database, create a post with two comments. Check both outcomes of `DeleteWithComments`.

| When | Expected result |
| --- | --- |
| Both deletes succeed | The post and its comments are gone. |
| A database trigger rejects the post deletion | The call returns an error. The post and both comments remain. |

See [Integration Tests](/testing/integration-tests) for isolated database setup.

## After Commit {#side-effects}

<span id="cache-and-transactions"></span>
<span id="storage-and-transactions"></span>

After the transaction commits, invalidate the cached post list. A database rollback cannot undo an email, queue message, or file deletion.

If every deleted post must trigger a notification, record the notification in an outbox table inside the same transaction. A worker delivers pending notifications and marks them sent. Make delivery safe to retry in case the worker stops between those steps.
