using Workly.Api.Dtos.MediaProviders;
using Workly.Api.Services;

namespace Workly.Api.Services.MediaProviders;

public interface IMediaProviderService
{
    Task<ServiceResult<List<MediaProviderConnectionDto>>> GetConnectionsAsync(
        Guid organizationId,
        Guid userId,
        CancellationToken cancellationToken);

    Task<ServiceResult<MediaProviderConnectUrlDto>> BeginConnectAsync(
        string provider,
        Guid organizationId,
        Guid userId,
        CancellationToken cancellationToken);

    Task<ProviderCallbackResult> CompleteConnectAsync(
        string provider,
        string state,
        string code,
        CancellationToken cancellationToken);

    Task<ServiceResult<bool>> DisconnectAsync(
        string provider,
        Guid organizationId,
        Guid userId,
        CancellationToken cancellationToken);

    Task<ServiceResult<GooglePickerSessionDto>> GetGooglePickerSessionAsync(
        Guid organizationId,
        Guid userId,
        CancellationToken cancellationToken);

    Task<ServiceResult<List<FrameIoProjectDto>>> GetFrameIoProjectsAsync(
        Guid organizationId,
        Guid userId,
        CancellationToken cancellationToken);

    Task<ServiceResult<List<FrameIoChildDto>>> GetFrameIoChildrenAsync(
        Guid organizationId,
        string folderId,
        Guid userId,
        CancellationToken cancellationToken);
}
