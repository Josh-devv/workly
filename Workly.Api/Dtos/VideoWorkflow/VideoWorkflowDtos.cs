using System.ComponentModel.DataAnnotations;

namespace Workly.Api.Dtos.VideoWorkflow;

public static class VideoProductionStages
{
    public const string Brief = "brief";
    public const string Editing = "editing";
    public const string InternalReview = "internal-review";
    public const string ClientReview = "client-review";
    public const string Revisions = "revisions";
    public const string Approved = "approved";
    public const string Delivered = "delivered";

    public static readonly string[] All =
    [
        Brief,
        Editing,
        InternalReview,
        ClientReview,
        Revisions,
        Approved,
        Delivered
    ];
}

public sealed record CreateVideoDeliverableDto
{
    [Required]
    public Guid ProjectId { get; init; }

    [Required]
    [StringLength(160)]
    public string Title { get; init; } = "";

    [StringLength(4000)]
    public string Description { get; init; } = "";

    public Guid? EditorUserId { get; init; }
    public DateOnly? DueDate { get; init; }
}

public sealed record UpdateVideoDeliverableDto
{
    [Required]
    [StringLength(160)]
    public string Title { get; init; } = "";

    [StringLength(4000)]
    public string Description { get; init; } = "";

    public Guid? EditorUserId { get; init; }
    public DateOnly? DueDate { get; init; }
    public bool ClientVisible { get; init; }
}

public sealed record UpdateVideoStageDto
{
    [Required]
    public string Stage { get; init; } = "";
}

public sealed record AddVideoRevisionDto
{
    [StringLength(2000)]
    public string? MediaUrl { get; init; }

    [StringLength(256)]
    public string? DriveFileId { get; init; }

    [StringLength(256)]
    public string? FrameIoFileId { get; init; }

    [StringLength(4000)]
    public string Notes { get; init; } = "";

    public bool SubmitForClientReview { get; init; }
}

public sealed record CreateVideoCommentDto
{
    public Guid? RevisionId { get; init; }

    [Required]
    [StringLength(4000, MinimumLength = 1)]
    public string Body { get; init; } = "";

    [Range(0, int.MaxValue)]
    public int? TimecodeSeconds { get; init; }

    public string Visibility { get; init; } = "internal";
}

public sealed record SubmitClientReviewDto
{
    [Required]
    public string Decision { get; init; } = "";

    [StringLength(4000)]
    public string Feedback { get; init; } = "";
}

public sealed record CreateClientInvitationDto
{
    [Required]
    public Guid ClientId { get; init; }

    [Required]
    [EmailAddress]
    [StringLength(320)]
    public string Email { get; init; } = "";
}

public sealed record VideoDeliverableDto(
    Guid Id,
    Guid ProjectId,
    string ProjectName,
    string Title,
    string Description,
    string ProductionStage,
    Guid? EditorUserId,
    DateOnly? DueDate,
    bool ClientVisible,
    string ApprovalStatus,
    IReadOnlyList<VideoRevisionDto> Revisions,
    IReadOnlyList<VideoCommentDto> Comments,
    DateTimeOffset CreatedAt,
    DateTimeOffset UpdatedAt,
    DateTimeOffset? DeliveredAt);

public sealed record VideoRevisionDto(
    Guid Id,
    int RevisionNumber,
    string? MediaUrl,
    string? DriveFileId,
    string? FrameIoFileId,
    bool ClientVisible,
    string Notes,
    Guid SubmittedBy,
    string? Decision,
    string? Feedback,
    DateTimeOffset CreatedAt);

public sealed record VideoCommentDto(
    Guid Id,
    Guid DeliverableId,
    Guid? RevisionId,
    Guid AuthorUserId,
    string Body,
    int? TimecodeSeconds,
    string Visibility,
    DateTimeOffset CreatedAt);

public sealed record ClientInvitationDto(
    Guid Id,
    Guid ClientId,
    string ClientName,
    string Email,
    string Token,
    DateTimeOffset ExpiresAt);

public sealed record ClientInvitationLookupDto(
    string ClientName,
    string OrganizationName,
    string Email,
    DateTimeOffset ExpiresAt);

public sealed record ClientPortalDeliverableDto(
    Guid Id,
    string ProjectName,
    string Title,
    string Description,
    string ProductionStage,
    DateOnly? DueDate,
    string ApprovalStatus,
    IReadOnlyList<VideoRevisionDto> Revisions,
    IReadOnlyList<VideoCommentDto> Comments);

public sealed record CreateClientPortalProjectUpdateDto
{
    [Required]
    [StringLength(160, MinimumLength = 1)]
    public string Title { get; init; } = "";

    [Required]
    [StringLength(4000, MinimumLength = 1)]
    public string Body { get; init; } = "";
}

public sealed record ClientPortalProjectUpdateDto(
    Guid Id,
    Guid ProjectId,
    string ProjectName,
    string Title,
    string Body,
    DateTimeOffset CreatedAt);

public sealed record ClientPortalAccessDto(bool HasAccess);
