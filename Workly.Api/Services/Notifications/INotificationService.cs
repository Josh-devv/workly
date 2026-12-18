using Workly.Api.Dtos;

namespace Workly.Api.Services.Notifications;

public interface INotificationService
{
    Task AddForOrganizationAsync(
        Guid organizationId,
        IReadOnlyCollection<Guid> relatedUserIds,
        string type,
        string title,
        string body,
        string resourceType,
        Guid? resourceId,
        CancellationToken cancellationToken);

    Task<List<NotificationDto>> GetForUserAsync(
        Guid userId,
        Guid organizationId,
        CancellationToken cancellationToken);

    Task<bool> MarkAsReadAsync(
        Guid notificationId,
        Guid userId,
        Guid organizationId,
        CancellationToken cancellationToken);

    Task MarkAllAsReadAsync(
        Guid userId,
        Guid organizationId,
        CancellationToken cancellationToken);
}
