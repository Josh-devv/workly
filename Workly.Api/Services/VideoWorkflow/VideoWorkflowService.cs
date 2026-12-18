using System.Security.Cryptography;
using System.Text;
using Microsoft.EntityFrameworkCore;
using Npgsql;
using Workly.Api.Data;
using Workly.Api.Dtos.VideoWorkflow;
using Workly.Api.Models;
using Workly.Api.Services;

namespace Workly.Api.Services.VideoWorkflow;

public sealed class VideoWorkflowService(WorklyDbContext context) : IVideoWorkflowService
{
    private static readonly HashSet<string> ClientFacingStages =
    [
        VideoProductionStages.ClientReview,
        VideoProductionStages.Revisions,
        VideoProductionStages.Approved,
        VideoProductionStages.Delivered
    ];

    public async Task<List<VideoDeliverableDto>> GetDeliverablesAsync(
        Guid userId,
        Guid? projectId,
        CancellationToken cancellationToken)
    {
        var deliverables = await AccessibleDeliverables(userId)
            .AsNoTracking()
            .Where(deliverable => projectId == null || deliverable.ProjectId == projectId)
            .OrderBy(deliverable => deliverable.DueDate)
            .ThenBy(deliverable => deliverable.Title)
            .ToListAsync(cancellationToken);

        return await MapDeliverablesAsync(deliverables, cancellationToken);
    }

    public async Task<ServiceResult<VideoDeliverableDto>> CreateDeliverableAsync(
        CreateVideoDeliverableDto request,
        Guid userId,
        CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(request.Title))
        {
            return ServiceResult<VideoDeliverableDto>.Failure(
                ServiceError.Invalid,
                "A deliverable title is required.");
        }

        var project = await AccessibleProjects(userId)
            .FirstOrDefaultAsync(
                item => item.Id == request.ProjectId,
                cancellationToken);
        if (project is null)
            return ServiceResult<VideoDeliverableDto>.Failure(ServiceError.NotFound);

        if (!await IsManager(project.OrganizationId, userId, cancellationToken))
        {
            return ServiceResult<VideoDeliverableDto>.Failure(
                ServiceError.Forbidden,
                "Only organization owners and admins can create deliverables.");
        }

        if (request.EditorUserId is Guid editorUserId &&
            !await IsOrganizationMember(project.OrganizationId, editorUserId, cancellationToken))
        {
            return ServiceResult<VideoDeliverableDto>.Failure(
                ServiceError.Invalid,
                "The assigned editor must belong to the project's organization.");
        }

        var now = DateTimeOffset.UtcNow;
        var deliverable = new VideoDeliverables
        {
            Id = Guid.NewGuid(),
            ProjectId = project.Id,
            Title = request.Title.Trim(),
            Description = request.Description.Trim(),
            ProductionStage = VideoProductionStages.Brief,
            EditorUserId = request.EditorUserId,
            DueDate = request.DueDate,
            ClientVisible = false,
            CreatedAt = now,
            UpdatedAt = now
        };

        context.VideoDeliverable.Add(deliverable);
        await context.SaveChangesAsync(cancellationToken);

        return ServiceResult<VideoDeliverableDto>.Success(
            (await MapDeliverablesAsync([deliverable], cancellationToken))[0]);
    }

    public async Task<ServiceResult<VideoDeliverableDto>> UpdateDeliverableAsync(
        Guid id,
        UpdateVideoDeliverableDto request,
        Guid userId,
        CancellationToken cancellationToken)
    {
        var deliverable = await AccessibleDeliverables(userId)
            .FirstOrDefaultAsync(item => item.Id == id, cancellationToken);
        if (deliverable is null)
            return ServiceResult<VideoDeliverableDto>.Failure(ServiceError.NotFound);

        var project = await context.Project
            .AsNoTracking()
            .FirstOrDefaultAsync(item => item.Id == deliverable.ProjectId, cancellationToken);
        if (project is null)
            return ServiceResult<VideoDeliverableDto>.Failure(ServiceError.NotFound);

        if (!await IsManager(project.OrganizationId, userId, cancellationToken))
            return ServiceResult<VideoDeliverableDto>.Failure(ServiceError.Forbidden);

        if (string.IsNullOrWhiteSpace(request.Title))
        {
            return ServiceResult<VideoDeliverableDto>.Failure(
                ServiceError.Invalid,
                "A deliverable title is required.");
        }

        if (request.EditorUserId is Guid editorUserId &&
            !await IsOrganizationMember(project.OrganizationId, editorUserId, cancellationToken))
        {
            return ServiceResult<VideoDeliverableDto>.Failure(
                ServiceError.Invalid,
                "The assigned editor must belong to the project's organization.");
        }

        if (request.ClientVisible &&
            !ClientFacingStages.Contains(deliverable.ProductionStage))
        {
            return ServiceResult<VideoDeliverableDto>.Failure(
                ServiceError.Invalid,
                "A deliverable can only be made visible to the client during review or after approval.");
        }

        deliverable.Title = request.Title.Trim();
        deliverable.Description = request.Description.Trim();
        deliverable.EditorUserId = request.EditorUserId;
        deliverable.DueDate = request.DueDate;
        deliverable.ClientVisible = request.ClientVisible;
        deliverable.UpdatedAt = DateTimeOffset.UtcNow;
        await context.SaveChangesAsync(cancellationToken);

        return ServiceResult<VideoDeliverableDto>.Success(
            (await MapDeliverablesAsync([deliverable], cancellationToken))[0]);
    }

    public async Task<ServiceResult<VideoDeliverableDto>> UpdateStageAsync(
        Guid id,
        string stage,
        Guid userId,
        CancellationToken cancellationToken)
    {
        if (!VideoProductionStages.All.Contains(stage, StringComparer.Ordinal))
        {
            return ServiceResult<VideoDeliverableDto>.Failure(
                ServiceError.Invalid,
                "Invalid production stage.");
        }

        var deliverable = await AccessibleDeliverables(userId)
            .FirstOrDefaultAsync(item => item.Id == id, cancellationToken);
        if (deliverable is null)
            return ServiceResult<VideoDeliverableDto>.Failure(ServiceError.NotFound);

        var project = await context.Project
            .AsNoTracking()
            .FirstOrDefaultAsync(item => item.Id == deliverable.ProjectId, cancellationToken);
        if (project is null)
            return ServiceResult<VideoDeliverableDto>.Failure(ServiceError.NotFound);

        var isManager = await IsManager(project.OrganizationId, userId, cancellationToken);
        if (!isManager && deliverable.EditorUserId != userId)
            return ServiceResult<VideoDeliverableDto>.Failure(ServiceError.Forbidden);

        if (stage == VideoProductionStages.Approved)
        {
            return ServiceResult<VideoDeliverableDto>.Failure(
                ServiceError.Invalid,
                "Client approval must be recorded through the review action.");
        }

        if (!CanTransition(deliverable.ProductionStage, stage))
        {
            return ServiceResult<VideoDeliverableDto>.Failure(
                ServiceError.Invalid,
                $"The production stage cannot move from {deliverable.ProductionStage} to {stage}.");
        }

        if (stage == VideoProductionStages.ClientReview)
        {
            var hasClientVisibleRevision = await context.VideoRevision.AnyAsync(
                revision =>
                    revision.DeliverableId == deliverable.Id &&
                    revision.ClientVisible,
                cancellationToken);
            if (!deliverable.ClientVisible || !hasClientVisibleRevision)
            {
                return ServiceResult<VideoDeliverableDto>.Failure(
                    ServiceError.Invalid,
                    "Submit a client-visible revision before moving this deliverable to client review.");
            }
        }

        deliverable.ProductionStage = stage;
        deliverable.UpdatedAt = DateTimeOffset.UtcNow;
        if (stage == VideoProductionStages.Delivered)
            deliverable.DeliveredAt ??= deliverable.UpdatedAt;
        await context.SaveChangesAsync(cancellationToken);

        return ServiceResult<VideoDeliverableDto>.Success(
            (await MapDeliverablesAsync([deliverable], cancellationToken))[0]);
    }

    public async Task<ServiceResult<VideoDeliverableDto>> AddRevisionAsync(
        Guid id,
        AddVideoRevisionDto request,
        Guid userId,
        CancellationToken cancellationToken)
    {
        var deliverable = await AccessibleDeliverables(userId)
            .FirstOrDefaultAsync(item => item.Id == id, cancellationToken);
        if (deliverable is null)
            return ServiceResult<VideoDeliverableDto>.Failure(ServiceError.NotFound);

        var project = await context.Project
            .AsNoTracking()
            .FirstOrDefaultAsync(item => item.Id == deliverable.ProjectId, cancellationToken);
        if (project is null)
            return ServiceResult<VideoDeliverableDto>.Failure(ServiceError.NotFound);

        var isManager = await IsManager(project.OrganizationId, userId, cancellationToken);
        if (!isManager && deliverable.EditorUserId != userId)
            return ServiceResult<VideoDeliverableDto>.Failure(ServiceError.Forbidden);

        if (!HasMediaReference(request))
        {
            return ServiceResult<VideoDeliverableDto>.Failure(
                ServiceError.Invalid,
                "Provide a media link or a Google Drive or Frame.io file ID.");
        }

        if (request.SubmitForClientReview &&
            !CanTransition(deliverable.ProductionStage, VideoProductionStages.ClientReview))
        {
            return ServiceResult<VideoDeliverableDto>.Failure(
                ServiceError.Invalid,
                "Move the deliverable through internal review before submitting it to the client.");
        }

        if (!string.IsNullOrWhiteSpace(request.MediaUrl) &&
            (!Uri.TryCreate(request.MediaUrl, UriKind.Absolute, out var mediaUri) ||
             mediaUri.Scheme != Uri.UriSchemeHttps))
        {
            return ServiceResult<VideoDeliverableDto>.Failure(
                ServiceError.Invalid,
                "Media links must use HTTPS.");
        }

        var currentRevisionNumber = await context.VideoRevision
            .Where(revision => revision.DeliverableId == id)
            .Select(revision => (int?)revision.RevisionNumber)
            .MaxAsync(cancellationToken) ?? 0;

        var revision = new VideoRevisions
        {
            Id = Guid.NewGuid(),
            DeliverableId = id,
            RevisionNumber = currentRevisionNumber + 1,
            MediaUrl = EmptyToNull(request.MediaUrl),
            DriveFileId = EmptyToNull(request.DriveFileId),
            FrameIoFileId = EmptyToNull(request.FrameIoFileId),
            ClientVisible = request.SubmitForClientReview,
            Notes = request.Notes.Trim(),
            SubmittedBy = userId,
            CreatedAt = DateTimeOffset.UtcNow
        };

        context.VideoRevision.Add(revision);
        deliverable.ProductionStage = request.SubmitForClientReview
            ? VideoProductionStages.ClientReview
            : VideoProductionStages.Editing;
        deliverable.ClientVisible = request.SubmitForClientReview;
        deliverable.UpdatedAt = DateTimeOffset.UtcNow;

        try
        {
            await context.SaveChangesAsync(cancellationToken);
        }
        catch (DbUpdateException exception) when (
            exception.InnerException is PostgresException
            {
                SqlState: PostgresErrorCodes.UniqueViolation
            })
        {
            return ServiceResult<VideoDeliverableDto>.Failure(
                ServiceError.Conflict,
                "A revision was added at the same time. Refresh the deliverable and try again.");
        }

        return ServiceResult<VideoDeliverableDto>.Success(
            (await MapDeliverablesAsync([deliverable], cancellationToken))[0]);
    }

    public async Task<ServiceResult<List<VideoCommentDto>>> GetCommentsAsync(
        Guid id,
        Guid userId,
        CancellationToken cancellationToken)
    {
        if (!await AccessibleDeliverables(userId)
                .AnyAsync(item => item.Id == id, cancellationToken))
        {
            return ServiceResult<List<VideoCommentDto>>.Failure(ServiceError.NotFound);
        }

        var commentRows = await context.VideoComment
            .AsNoTracking()
            .Where(comment => comment.DeliverableId == id)
            .OrderBy(comment => comment.CreatedAt)
            .ToListAsync(cancellationToken);

        return ServiceResult<List<VideoCommentDto>>.Success(
            commentRows.Select(ToCommentDto).ToList());
    }

    public async Task<ServiceResult<VideoCommentDto>> AddCommentAsync(
        Guid id,
        CreateVideoCommentDto request,
        Guid userId,
        CancellationToken cancellationToken)
    {
        var deliverable = await AccessibleDeliverables(userId)
            .FirstOrDefaultAsync(item => item.Id == id, cancellationToken);
        if (deliverable is null)
            return ServiceResult<VideoCommentDto>.Failure(ServiceError.NotFound);

        var project = await context.Project
            .AsNoTracking()
            .FirstOrDefaultAsync(item => item.Id == deliverable.ProjectId, cancellationToken);
        if (project is null)
            return ServiceResult<VideoCommentDto>.Failure(ServiceError.NotFound);

        var isManager = await IsManager(project.OrganizationId, userId, cancellationToken);
        if (!isManager && deliverable.EditorUserId != userId)
            return ServiceResult<VideoCommentDto>.Failure(ServiceError.Forbidden);

        if (!IsValidComment(request))
            return ServiceResult<VideoCommentDto>.Failure(ServiceError.Invalid, "Invalid comment.");

        if (request.Visibility == "client" &&
            (!deliverable.ClientVisible ||
             !ClientFacingStages.Contains(deliverable.ProductionStage)))
        {
            return ServiceResult<VideoCommentDto>.Failure(
                ServiceError.Invalid,
                "Client comments can only be shared while the deliverable is visible to the client.");
        }

        if (request.RevisionId is Guid revisionId &&
            !await context.VideoRevision.AnyAsync(
                revision => revision.Id == revisionId && revision.DeliverableId == id,
                cancellationToken))
        {
            return ServiceResult<VideoCommentDto>.Failure(
                ServiceError.Invalid,
                "The selected revision does not belong to this deliverable.");
        }

        var comment = new VideoComments
        {
            Id = Guid.NewGuid(),
            DeliverableId = id,
            RevisionId = request.RevisionId,
            AuthorUserId = userId,
            Body = request.Body.Trim(),
            TimecodeSeconds = request.TimecodeSeconds,
            Visibility = request.Visibility,
            CreatedAt = DateTimeOffset.UtcNow
        };

        context.VideoComment.Add(comment);
        await context.SaveChangesAsync(cancellationToken);
        return ServiceResult<VideoCommentDto>.Success(ToCommentDto(comment));
    }

    public async Task<ServiceResult<ClientInvitationDto>> CreateClientInvitationAsync(
        CreateClientInvitationDto request,
        Guid userId,
        CancellationToken cancellationToken)
    {
        var email = request.Email.Trim().ToLowerInvariant();
        var client = await context.Client.FirstOrDefaultAsync(
            item => item.Id == request.ClientId,
            cancellationToken);
        if (client is null)
            return ServiceResult<ClientInvitationDto>.Failure(ServiceError.NotFound);

        if (!await IsManager(client.OrganizationId, userId, cancellationToken))
            return ServiceResult<ClientInvitationDto>.Failure(ServiceError.Forbidden);

        var existingUser = await context.ClientPortalUser.AnyAsync(
            item => item.ClientId == client.Id && item.Email.ToLower() == email,
            cancellationToken);
        if (existingUser)
        {
            return ServiceResult<ClientInvitationDto>.Failure(
                ServiceError.Conflict,
                "This email already has access to the client portal.");
        }

        var now = DateTimeOffset.UtcNow;
        var pendingInvitation = await context.ClientInvitation.FirstOrDefaultAsync(
            item =>
                item.ClientId == client.Id &&
                item.Email.ToLower() == email &&
                item.AcceptedAt == null &&
                item.ExpiresAt > now,
            cancellationToken);
        if (pendingInvitation is not null)
        {
            return ServiceResult<ClientInvitationDto>.Failure(
                ServiceError.Conflict,
                "A valid invitation already exists for this email.");
        }

        var token = Convert.ToHexString(RandomNumberGenerator.GetBytes(32))
            .ToLowerInvariant();
        var invitation = new ClientInvitations
        {
            Id = Guid.NewGuid(),
            ClientId = client.Id,
            OrganizationId = client.OrganizationId,
            Email = email,
            TokenHash = HashToken(token),
            InvitedBy = userId,
            ExpiresAt = now.AddDays(7),
            CreatedAt = now
        };

        context.ClientInvitation.Add(invitation);
        await context.SaveChangesAsync(cancellationToken);

        return ServiceResult<ClientInvitationDto>.Success(
            new ClientInvitationDto(
                invitation.Id,
                client.Id,
                client.Name,
                email,
                token,
                invitation.ExpiresAt));
    }

    public async Task<ClientInvitationLookupDto?> GetClientInvitationAsync(
        string token,
        CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(token))
            return null;

        var hash = HashToken(token);
        return await (
            from invitation in context.ClientInvitation.AsNoTracking()
            join client in context.Client.AsNoTracking()
                on invitation.ClientId equals client.Id
            join organization in context.Organization.AsNoTracking()
                on invitation.OrganizationId equals organization.Id
            where invitation.TokenHash == hash &&
                  invitation.AcceptedAt == null &&
                  invitation.ExpiresAt > DateTimeOffset.UtcNow
            select new ClientInvitationLookupDto(
                client.Name,
                organization.Name,
                invitation.Email,
                invitation.ExpiresAt))
            .FirstOrDefaultAsync(cancellationToken);
    }

    public async Task<ServiceResult<bool>> AcceptClientInvitationAsync(
        string token,
        Guid userId,
        string? email,
        CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(email))
        {
            return ServiceResult<bool>.Failure(
                ServiceError.Forbidden,
                "Your signed-in account must have an email address.");
        }

        var hash = HashToken(token);
        await using var transaction =
            await context.Database.BeginTransactionAsync(cancellationToken);
        var invitation = await context.ClientInvitation
            .FromSqlInterpolated(
                $"SELECT * FROM client_invitations WHERE token_hash = {hash} FOR UPDATE")
            .FirstOrDefaultAsync(cancellationToken);

        if (invitation is null ||
            invitation.AcceptedAt is not null ||
            invitation.ExpiresAt <= DateTimeOffset.UtcNow)
        {
            return ServiceResult<bool>.Failure(
                ServiceError.NotFound,
                "Invitation not found, already accepted, or expired.");
        }

        if (!string.Equals(
                invitation.Email,
                email.Trim(),
                StringComparison.OrdinalIgnoreCase))
        {
            return ServiceResult<bool>.Failure(
                ServiceError.Forbidden,
                "Sign in with the email address that received this invitation.");
        }

        var alreadyLinked = await context.ClientPortalUser.AnyAsync(
            item => item.ClientId == invitation.ClientId && item.UserId == userId,
            cancellationToken);
        if (alreadyLinked)
        {
            return ServiceResult<bool>.Failure(
                ServiceError.Conflict,
                "This account already has access to the client portal.");
        }

        context.ClientPortalUser.Add(new ClientPortalUsers
        {
            Id = Guid.NewGuid(),
            ClientId = invitation.ClientId,
            UserId = userId,
            Email = invitation.Email,
            CreatedAt = DateTimeOffset.UtcNow
        });
        invitation.AcceptedAt = DateTimeOffset.UtcNow;
        invitation.AcceptedBy = userId;
        await context.SaveChangesAsync(cancellationToken);
        await transaction.CommitAsync(cancellationToken);

        return ServiceResult<bool>.Success(true);
    }

    public async Task<List<ClientPortalDeliverableDto>> GetClientDeliverablesAsync(
        Guid userId,
        CancellationToken cancellationToken)
    {
        var clientIds = await context.ClientPortalUser
            .AsNoTracking()
            .Where(clientUser => clientUser.UserId == userId)
            .Select(clientUser => clientUser.ClientId)
            .ToListAsync(cancellationToken);

        if (clientIds.Count == 0)
            return [];

        var deliverables = await (
            from deliverable in context.VideoDeliverable.AsNoTracking()
            join project in context.Project.AsNoTracking()
                on deliverable.ProjectId equals project.Id
            where clientIds.Contains(project.ClientId) &&
                  deliverable.ClientVisible &&
                  (deliverable.ProductionStage == VideoProductionStages.ClientReview ||
                   deliverable.ProductionStage == VideoProductionStages.Revisions ||
                   deliverable.ProductionStage == VideoProductionStages.Approved ||
                   deliverable.ProductionStage == VideoProductionStages.Delivered)
            orderby deliverable.DueDate, deliverable.Title
            select new { Deliverable = deliverable, ProjectName = project.Name })
            .ToListAsync(cancellationToken);

        var deliverableIds = deliverables.Select(item => item.Deliverable.Id).ToArray();
        var revisionRows = deliverableIds.Length == 0
            ? []
            : await context.VideoRevision
                .AsNoTracking()
                .Where(revision =>
                    deliverableIds.Contains(revision.DeliverableId) &&
                    revision.ClientVisible)
                .OrderBy(revision => revision.RevisionNumber)
                .ToListAsync(cancellationToken);

        var revisionIds = revisionRows.Select(revision => revision.Id).ToArray();
        var reviewRows = revisionIds.Length == 0
            ? []
            : await context.VideoReview
                .AsNoTracking()
                .Where(review => revisionIds.Contains(review.RevisionId))
                .OrderByDescending(review => review.CreatedAt)
                .ToListAsync(cancellationToken);
        var latestReview = reviewRows
            .GroupBy(review => review.RevisionId)
            .ToDictionary(group => group.Key, group => group.First());
        var commentRows = deliverableIds.Length == 0
            ? []
            : await context.VideoComment
                .AsNoTracking()
                .Where(comment =>
                    deliverableIds.Contains(comment.DeliverableId) &&
                    comment.Visibility == "client")
                .OrderBy(comment => comment.CreatedAt)
                .ToListAsync(cancellationToken);
        var comments = commentRows.Select(ToCommentDto).ToList();

        var revisionsByDeliverable = revisionRows
            .GroupBy(revision => revision.DeliverableId)
            .ToDictionary(
                group => group.Key,
                group => (IReadOnlyList<VideoRevisionDto>)group
                    .Select(revision => ToRevisionDto(revision, latestReview))
                    .ToList());
        var commentsByDeliverable = comments
            .GroupBy(comment => comment.DeliverableId)
            .ToDictionary(group => group.Key, group => (IReadOnlyList<VideoCommentDto>)group.ToList());

        return deliverables.Select(item =>
        {
            revisionsByDeliverable.TryGetValue(item.Deliverable.Id, out var revisions);
            commentsByDeliverable.TryGetValue(item.Deliverable.Id, out var deliverableComments);
            var latestRevision = revisions?.LastOrDefault();

            return new ClientPortalDeliverableDto(
                item.Deliverable.Id,
                item.ProjectName,
                item.Deliverable.Title,
                item.Deliverable.Description,
                item.Deliverable.ProductionStage,
                item.Deliverable.DueDate,
                latestRevision?.Decision ?? "pending",
                revisions ?? [],
                deliverableComments ?? []);
        }).ToList();
    }

    public Task<bool> HasClientPortalAccessAsync(
        Guid userId,
        CancellationToken cancellationToken) =>
        context.ClientPortalUser.AnyAsync(
            clientUser => clientUser.UserId == userId,
            cancellationToken);

    public async Task<List<ClientPortalProjectUpdateDto>> GetClientProjectUpdatesAsync(
        Guid userId,
        CancellationToken cancellationToken)
    {
        var clientIds = await context.ClientPortalUser
            .AsNoTracking()
            .Where(clientUser => clientUser.UserId == userId)
            .Select(clientUser => clientUser.ClientId)
            .ToListAsync(cancellationToken);

        if (clientIds.Count == 0)
            return [];

        return await (
            from update in context.ClientProjectUpdate.AsNoTracking()
            join project in context.Project.AsNoTracking()
                on update.ProjectId equals project.Id
            where clientIds.Contains(project.ClientId)
            orderby update.CreatedAt descending
            select new ClientPortalProjectUpdateDto(
                update.Id,
                project.Id,
                project.Name,
                update.Title,
                update.Body,
                update.CreatedAt))
            .ToListAsync(cancellationToken);
    }

    public async Task<ServiceResult<ClientPortalProjectUpdateDto>> CreateClientProjectUpdateAsync(
        Guid projectId,
        CreateClientPortalProjectUpdateDto request,
        Guid userId,
        CancellationToken cancellationToken)
    {
        var title = request.Title.Trim();
        var body = request.Body.Trim();
        if (title.Length is 0 or > 160 || body.Length is 0 or > 4000)
        {
            return ServiceResult<ClientPortalProjectUpdateDto>.Failure(
                ServiceError.Invalid,
                "Enter a title and an update of up to 4,000 characters.");
        }

        var project = await AccessibleProjects(userId)
            .FirstOrDefaultAsync(item => item.Id == projectId, cancellationToken);
        if (project is null)
            return ServiceResult<ClientPortalProjectUpdateDto>.Failure(ServiceError.NotFound);

        if (!await IsManager(project.OrganizationId, userId, cancellationToken))
            return ServiceResult<ClientPortalProjectUpdateDto>.Failure(ServiceError.Forbidden);

        var update = new ClientProjectUpdates
        {
            Id = Guid.NewGuid(),
            ProjectId = project.Id,
            AuthorUserId = userId,
            Title = title,
            Body = body,
            CreatedAt = DateTimeOffset.UtcNow
        };
        context.ClientProjectUpdate.Add(update);
        await context.SaveChangesAsync(cancellationToken);

        return ServiceResult<ClientPortalProjectUpdateDto>.Success(
            new ClientPortalProjectUpdateDto(
                update.Id,
                project.Id,
                project.Name,
                update.Title,
                update.Body,
                update.CreatedAt));
    }

    public async Task<ServiceResult<VideoRevisionDto>> SubmitClientReviewAsync(
        Guid id,
        SubmitClientReviewDto request,
        Guid userId,
        CancellationToken cancellationToken)
    {
        if (request.Decision is not ("approved" or "changes-requested"))
        {
            return ServiceResult<VideoRevisionDto>.Failure(
                ServiceError.Invalid,
                "Choose approved or changes-requested.");
        }

        if (request.Decision == "changes-requested" &&
            string.IsNullOrWhiteSpace(request.Feedback))
        {
            return ServiceResult<VideoRevisionDto>.Failure(
                ServiceError.Invalid,
                "Add feedback when requesting changes.");
        }

        var deliverable = await ClientAccessibleDeliverables(userId)
            .FirstOrDefaultAsync(item => item.Id == id, cancellationToken);
        if (deliverable is null ||
            !deliverable.ClientVisible ||
            deliverable.ProductionStage != VideoProductionStages.ClientReview)
        {
            return ServiceResult<VideoRevisionDto>.Failure(ServiceError.NotFound);
        }

        var revision = await context.VideoRevision
            .Where(item => item.DeliverableId == id && item.ClientVisible)
            .OrderByDescending(item => item.RevisionNumber)
            .FirstOrDefaultAsync(cancellationToken);
        if (revision is null)
            return ServiceResult<VideoRevisionDto>.Failure(ServiceError.NotFound);

        var review = new VideoReviews
        {
            Id = Guid.NewGuid(),
            RevisionId = revision.Id,
            ClientUserId = userId,
            Decision = request.Decision,
            Feedback = request.Feedback.Trim(),
            CreatedAt = DateTimeOffset.UtcNow
        };
        context.VideoReview.Add(review);
        deliverable.ProductionStage = request.Decision == "approved"
            ? VideoProductionStages.Approved
            : VideoProductionStages.Revisions;
        deliverable.UpdatedAt = DateTimeOffset.UtcNow;
        await context.SaveChangesAsync(cancellationToken);

        return ServiceResult<VideoRevisionDto>.Success(
            ToRevisionDto(revision, new Dictionary<Guid, VideoReviews>
            {
                [review.RevisionId] = review
            }));
    }

    public async Task<ServiceResult<VideoCommentDto>> AddClientCommentAsync(
        Guid id,
        CreateVideoCommentDto request,
        Guid userId,
        CancellationToken cancellationToken)
    {
        var deliverable = await ClientAccessibleDeliverables(userId)
            .FirstOrDefaultAsync(item => item.Id == id, cancellationToken);
        if (deliverable is null ||
            !deliverable.ClientVisible ||
            deliverable.ProductionStage != VideoProductionStages.ClientReview)
        {
            return ServiceResult<VideoCommentDto>.Failure(ServiceError.NotFound);
        }

        if (!IsValidComment(request))
            return ServiceResult<VideoCommentDto>.Failure(ServiceError.Invalid, "Invalid comment.");

        var revision = await context.VideoRevision
            .Where(item => item.DeliverableId == id && item.ClientVisible)
            .OrderByDescending(item => item.RevisionNumber)
            .FirstOrDefaultAsync(cancellationToken);
        if (revision is null)
            return ServiceResult<VideoCommentDto>.Failure(ServiceError.NotFound);

        if (request.RevisionId is Guid revisionId && revisionId != revision.Id)
        {
            return ServiceResult<VideoCommentDto>.Failure(
                ServiceError.Invalid,
                "Comments can only be added to the current review revision.");
        }

        var comment = new VideoComments
        {
            Id = Guid.NewGuid(),
            DeliverableId = id,
            RevisionId = revision.Id,
            AuthorUserId = userId,
            Body = request.Body.Trim(),
            TimecodeSeconds = request.TimecodeSeconds,
            Visibility = "client",
            CreatedAt = DateTimeOffset.UtcNow
        };
        context.VideoComment.Add(comment);
        await context.SaveChangesAsync(cancellationToken);

        return ServiceResult<VideoCommentDto>.Success(ToCommentDto(comment));
    }

    private IQueryable<VideoDeliverables> AccessibleDeliverables(Guid userId) =>
        context.VideoDeliverable.Where(deliverable =>
            context.Project.Any(project =>
                project.Id == deliverable.ProjectId &&
                context.OrgMember.Any(member =>
                    member.OrganizationId == project.OrganizationId &&
                    member.UserId == userId)));

    private IQueryable<Projects> AccessibleProjects(Guid userId) =>
        context.Project.Where(project =>
            context.OrgMember.Any(member =>
                member.OrganizationId == project.OrganizationId &&
                member.UserId == userId));

    private IQueryable<VideoDeliverables> ClientAccessibleDeliverables(Guid userId) =>
        context.VideoDeliverable.Where(deliverable =>
            context.Project.Any(project =>
                project.Id == deliverable.ProjectId &&
                context.ClientPortalUser.Any(clientUser =>
                    clientUser.ClientId == project.ClientId &&
                    clientUser.UserId == userId)));

    private Task<bool> IsManager(
        Guid organizationId,
        Guid userId,
        CancellationToken cancellationToken) =>
        context.OrgMember.AnyAsync(
            member =>
                member.OrganizationId == organizationId &&
                member.UserId == userId &&
                (member.Role == "owner" || member.Role == "admin"),
            cancellationToken);

    private Task<bool> IsOrganizationMember(
        Guid organizationId,
        Guid userId,
        CancellationToken cancellationToken) =>
        context.OrgMember.AnyAsync(
            member =>
                member.OrganizationId == organizationId &&
                member.UserId == userId,
            cancellationToken);

    private async Task<List<VideoDeliverableDto>> MapDeliverablesAsync(
        List<VideoDeliverables> deliverables,
        CancellationToken cancellationToken)
    {
        if (deliverables.Count == 0)
            return [];

        var deliverableIds = deliverables.Select(item => item.Id).ToArray();
        var projectIds = deliverables.Select(item => item.ProjectId).Distinct().ToArray();
        var projectNames = await context.Project
            .AsNoTracking()
            .Where(project => projectIds.Contains(project.Id))
            .ToDictionaryAsync(project => project.Id, project => project.Name, cancellationToken);

        var revisions = await context.VideoRevision
            .AsNoTracking()
            .Where(revision => deliverableIds.Contains(revision.DeliverableId))
            .OrderBy(revision => revision.RevisionNumber)
            .ToListAsync(cancellationToken);

        var revisionIds = revisions.Select(revision => revision.Id).ToArray();
        var reviews = revisionIds.Length == 0
            ? []
            : await context.VideoReview
                .AsNoTracking()
                .Where(review => revisionIds.Contains(review.RevisionId))
                .OrderByDescending(review => review.CreatedAt)
                .ToListAsync(cancellationToken);
        var latestReviews = reviews
            .GroupBy(review => review.RevisionId)
            .ToDictionary(group => group.Key, group => group.First());

        var revisionsByDeliverable = revisions
            .GroupBy(revision => revision.DeliverableId)
            .ToDictionary(
                group => group.Key,
                group => (IReadOnlyList<VideoRevisionDto>)group
                    .Select(revision => ToRevisionDto(revision, latestReviews))
                    .ToList());
        var commentRows = await context.VideoComment
            .AsNoTracking()
            .Where(comment => deliverableIds.Contains(comment.DeliverableId))
            .OrderBy(comment => comment.CreatedAt)
            .ToListAsync(cancellationToken);
        var commentsByDeliverable = commentRows
            .GroupBy(comment => comment.DeliverableId)
            .ToDictionary(
                group => group.Key,
                group => (IReadOnlyList<VideoCommentDto>)group
                    .Select(ToCommentDto)
                    .ToList());

        return deliverables.Select(deliverable =>
        {
            revisionsByDeliverable.TryGetValue(deliverable.Id, out var history);
            commentsByDeliverable.TryGetValue(deliverable.Id, out var commentHistory);
            var revisionsForDeliverable = history ?? [];
            var commentsForDeliverable = commentHistory ?? [];
            var latestReviewStatus = revisionsForDeliverable
                .LastOrDefault(revision => revision.ClientVisible);

            return new VideoDeliverableDto(
                deliverable.Id,
                deliverable.ProjectId,
                projectNames.GetValueOrDefault(deliverable.ProjectId, ""),
                deliverable.Title,
                deliverable.Description,
                deliverable.ProductionStage,
                deliverable.EditorUserId,
                deliverable.DueDate,
                deliverable.ClientVisible,
                latestReviewStatus?.Decision ?? "not-submitted",
                revisionsForDeliverable,
                commentsForDeliverable,
                deliverable.CreatedAt,
                deliverable.UpdatedAt,
                deliverable.DeliveredAt);
        }).ToList();
    }

    private static bool CanTransition(string currentStage, string nextStage) =>
        (currentStage, nextStage) switch
        {
            (VideoProductionStages.Brief, VideoProductionStages.Editing) => true,
            (VideoProductionStages.Editing, VideoProductionStages.InternalReview) => true,
            (VideoProductionStages.InternalReview, VideoProductionStages.Editing) => true,
            (VideoProductionStages.InternalReview, VideoProductionStages.ClientReview) => true,
            (VideoProductionStages.ClientReview, VideoProductionStages.Revisions) => true,
            (VideoProductionStages.Revisions, VideoProductionStages.Editing) => true,
            (VideoProductionStages.Revisions, VideoProductionStages.ClientReview) => true,
            (VideoProductionStages.Approved, VideoProductionStages.Delivered) => true,
            (VideoProductionStages.Delivered, VideoProductionStages.Revisions) => true,
            _ => false
        };

    private static bool HasMediaReference(AddVideoRevisionDto request) =>
        !string.IsNullOrWhiteSpace(request.MediaUrl) ||
        !string.IsNullOrWhiteSpace(request.DriveFileId) ||
        !string.IsNullOrWhiteSpace(request.FrameIoFileId);

    private static bool IsValidComment(CreateVideoCommentDto request) =>
        !string.IsNullOrWhiteSpace(request.Body) &&
        request.TimecodeSeconds is null or >= 0 &&
        request.Visibility is "internal" or "client";

    private static string? EmptyToNull(string? value) =>
        string.IsNullOrWhiteSpace(value) ? null : value.Trim();

    private static string HashToken(string token) =>
        Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(token)))
            .ToLowerInvariant();

    private static VideoRevisionDto ToRevisionDto(
        VideoRevisions revision,
        IReadOnlyDictionary<Guid, VideoReviews> latestReviews)
    {
        latestReviews.TryGetValue(revision.Id, out var review);
        return new VideoRevisionDto(
            revision.Id,
            revision.RevisionNumber,
            revision.MediaUrl,
            revision.DriveFileId,
            revision.FrameIoFileId,
            revision.ClientVisible,
            revision.Notes,
            revision.SubmittedBy,
            review?.Decision,
            review?.Feedback,
            revision.CreatedAt);
    }

    private static VideoCommentDto ToCommentDto(VideoComments comment) =>
        new(
            comment.Id,
            comment.DeliverableId,
            comment.RevisionId,
            comment.AuthorUserId,
            comment.Body,
            comment.TimecodeSeconds,
            comment.Visibility,
            comment.CreatedAt);
}
