using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace Workly.Api.Models;

[Table("video_deliverables")]
public sealed class VideoDeliverables
{
    [Key]
    [Column("id")]
    public Guid Id { get; set; }

    [Column("project_id")]
    public Guid ProjectId { get; set; }

    [Column("title")]
    public string Title { get; set; } = "";

    [Column("description")]
    public string Description { get; set; } = "";

    [Column("production_stage")]
    public string ProductionStage { get; set; } = "brief";

    [Column("editor_user_id")]
    public Guid? EditorUserId { get; set; }

    [Column("due_date")]
    public DateOnly? DueDate { get; set; }

    [Column("client_visible")]
    public bool ClientVisible { get; set; }

    [Column("created_at")]
    public DateTimeOffset CreatedAt { get; set; }

    [Column("updated_at")]
    public DateTimeOffset UpdatedAt { get; set; }

    [Column("delivered_at")]
    public DateTimeOffset? DeliveredAt { get; set; }
}

[Table("video_revisions")]
public sealed class VideoRevisions
{
    [Key]
    [Column("id")]
    public Guid Id { get; set; }

    [Column("deliverable_id")]
    public Guid DeliverableId { get; set; }

    [Column("revision_number")]
    public int RevisionNumber { get; set; }

    [Column("media_url")]
    public string? MediaUrl { get; set; }

    [Column("drive_file_id")]
    public string? DriveFileId { get; set; }

    [Column("frameio_file_id")]
    public string? FrameIoFileId { get; set; }

    [Column("client_visible")]
    public bool ClientVisible { get; set; }

    [Column("notes")]
    public string Notes { get; set; } = "";

    [Column("submitted_by")]
    public Guid SubmittedBy { get; set; }

    [Column("created_at")]
    public DateTimeOffset CreatedAt { get; set; }
}

[Table("video_reviews")]
public sealed class VideoReviews
{
    [Key]
    [Column("id")]
    public Guid Id { get; set; }

    [Column("revision_id")]
    public Guid RevisionId { get; set; }

    [Column("client_user_id")]
    public Guid ClientUserId { get; set; }

    [Column("decision")]
    public string Decision { get; set; } = "";

    [Column("feedback")]
    public string Feedback { get; set; } = "";

    [Column("created_at")]
    public DateTimeOffset CreatedAt { get; set; }
}

[Table("video_comments")]
public sealed class VideoComments
{
    [Key]
    [Column("id")]
    public Guid Id { get; set; }

    [Column("deliverable_id")]
    public Guid DeliverableId { get; set; }

    [Column("revision_id")]
    public Guid? RevisionId { get; set; }

    [Column("author_user_id")]
    public Guid AuthorUserId { get; set; }

    [Column("body")]
    public string Body { get; set; } = "";

    [Column("timecode_seconds")]
    public int? TimecodeSeconds { get; set; }

    [Column("visibility")]
    public string Visibility { get; set; } = "internal";

    [Column("created_at")]
    public DateTimeOffset CreatedAt { get; set; }
}

[Table("client_portal_users")]
public sealed class ClientPortalUsers
{
    [Key]
    [Column("id")]
    public Guid Id { get; set; }

    [Column("client_id")]
    public Guid ClientId { get; set; }

    [Column("user_id")]
    public Guid UserId { get; set; }

    [Column("email")]
    public string Email { get; set; } = "";

    [Column("created_at")]
    public DateTimeOffset CreatedAt { get; set; }
}

[Table("client_project_updates")]
public sealed class ClientProjectUpdates
{
    [Key]
    [Column("id")]
    public Guid Id { get; set; }

    [Column("project_id")]
    public Guid ProjectId { get; set; }

    [Column("author_user_id")]
    public Guid AuthorUserId { get; set; }

    [Column("title")]
    public string Title { get; set; } = "";

    [Column("body")]
    public string Body { get; set; } = "";

    [Column("created_at")]
    public DateTimeOffset CreatedAt { get; set; }
}

[Table("client_invitations")]
public sealed class ClientInvitations
{
    [Key]
    [Column("id")]
    public Guid Id { get; set; }

    [Column("client_id")]
    public Guid ClientId { get; set; }

    [Column("organization_id")]
    public Guid OrganizationId { get; set; }

    [Column("email")]
    public string Email { get; set; } = "";

    [Column("token_hash")]
    public string TokenHash { get; set; } = "";

    [Column("invited_by")]
    public Guid InvitedBy { get; set; }

    [Column("expires_at")]
    public DateTimeOffset ExpiresAt { get; set; }

    [Column("accepted_at")]
    public DateTimeOffset? AcceptedAt { get; set; }

    [Column("accepted_by")]
    public Guid? AcceptedBy { get; set; }

    [Column("created_at")]
    public DateTimeOffset CreatedAt { get; set; }
}
