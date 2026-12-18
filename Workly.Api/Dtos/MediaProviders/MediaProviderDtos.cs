namespace Workly.Api.Dtos.MediaProviders;

public sealed record ConnectMediaProviderDto(Guid OrganizationId);

public sealed record MediaProviderConnectionDto(
    string Provider,
    string AccountName,
    string? Email,
    DateTimeOffset ConnectedAt);

public sealed record MediaProviderConnectUrlDto(string Url);

public sealed record GooglePickerSessionDto(
    string AccessToken,
    string DeveloperKey,
    string ProjectNumber);

public sealed record FrameIoProjectDto(
    string Id,
    string Name,
    string RootFolderId);

public sealed record FrameIoChildDto(
    string Id,
    string Name,
    string Type,
    string? ViewUrl,
    string? MediaType,
    string? ParentId);

public sealed record ProviderCallbackResult(
    bool Succeeded,
    string Provider,
    Guid? OrganizationId);
