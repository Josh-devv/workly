namespace Workly.Api.Dtos;

public sealed record NotificationDto(
    Guid Id,
    string Type,
    string Title,
    string Body,
    string ResourceType,
    Guid? ResourceId,
    DateTimeOffset CreatedAt,
    DateTimeOffset? ReadAt);
