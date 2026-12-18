using Workly.Api.Dtos.VideoWorkflow;
using Workly.Api.Services;

namespace Workly.Api.Services.VideoWorkflow;

public interface IVideoWorkflowService
{
    Task<List<VideoDeliverableDto>> GetDeliverablesAsync(
        Guid userId,
        Guid? projectId,
        CancellationToken cancellationToken);

    Task<ServiceResult<VideoDeliverableDto>> CreateDeliverableAsync(
        CreateVideoDeliverableDto request,
        Guid userId,
        CancellationToken cancellationToken);

    Task<ServiceResult<VideoDeliverableDto>> UpdateDeliverableAsync(
        Guid id,
        UpdateVideoDeliverableDto request,
        Guid userId,
        CancellationToken cancellationToken);

    Task<ServiceResult<VideoDeliverableDto>> UpdateStageAsync(
        Guid id,
        string stage,
        Guid userId,
        CancellationToken cancellationToken);

    Task<ServiceResult<VideoDeliverableDto>> AddRevisionAsync(
        Guid id,
        AddVideoRevisionDto request,
        Guid userId,
        CancellationToken cancellationToken);

    Task<ServiceResult<List<VideoCommentDto>>> GetCommentsAsync(
        Guid id,
        Guid userId,
        CancellationToken cancellationToken);

    Task<ServiceResult<VideoCommentDto>> AddCommentAsync(
        Guid id,
        CreateVideoCommentDto request,
        Guid userId,
        CancellationToken cancellationToken);

    Task<ServiceResult<ClientInvitationDto>> CreateClientInvitationAsync(
        CreateClientInvitationDto request,
        Guid userId,
        CancellationToken cancellationToken);

    Task<ClientInvitationLookupDto?> GetClientInvitationAsync(
        string token,
        CancellationToken cancellationToken);

    Task<ServiceResult<bool>> AcceptClientInvitationAsync(
        string token,
        Guid userId,
        string? email,
        CancellationToken cancellationToken);

    Task<List<ClientPortalDeliverableDto>> GetClientDeliverablesAsync(
        Guid userId,
        CancellationToken cancellationToken);

    Task<bool> HasClientPortalAccessAsync(
        Guid userId,
        CancellationToken cancellationToken);

    Task<List<ClientPortalProjectUpdateDto>> GetClientProjectUpdatesAsync(
        Guid userId,
        CancellationToken cancellationToken);

    Task<ServiceResult<ClientPortalProjectUpdateDto>> CreateClientProjectUpdateAsync(
        Guid projectId,
        CreateClientPortalProjectUpdateDto request,
        Guid userId,
        CancellationToken cancellationToken);

    Task<ServiceResult<VideoRevisionDto>> SubmitClientReviewAsync(
        Guid id,
        SubmitClientReviewDto request,
        Guid userId,
        CancellationToken cancellationToken);

    Task<ServiceResult<VideoCommentDto>> AddClientCommentAsync(
        Guid id,
        CreateVideoCommentDto request,
        Guid userId,
        CancellationToken cancellationToken);
}
