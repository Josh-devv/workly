using Microsoft.EntityFrameworkCore;
using Workly.Api.Data;
using Workly.Api.Dtos;
using Workly.Api.Models;
using NotificationRecord = Workly.Api.Models.Notifications;

namespace Workly.Api.Services.Notifications;

public sealed class NotificationService(WorklyDbContext context) : INotificationService
{
    public async Task AddForOrganizationAsync(
        Guid organizationId,
        IReadOnlyCollection<Guid> relatedUserIds,
        string type,
        string title,
        string body,
        string resourceType,
        Guid? resourceId,
        CancellationToken cancellationToken)
    {
        var managerIds = await context.OrgMember
            .AsNoTracking()
            .Where(member =>
                member.OrganizationId == organizationId &&
                (member.Role == "owner" || member.Role == "admin"))
            .Select(member => member.UserId)
            .ToListAsync(cancellationToken);

        var relatedMembers = await context.OrgMember
            .AsNoTracking()
            .Where(member =>
                member.OrganizationId == organizationId &&
                relatedUserIds.Contains(member.UserId))
            .Select(member => member.UserId)
            .ToListAsync(cancellationToken);

        var recipients = managerIds
            .Concat(relatedMembers)
            .Where(userId => userId != Guid.Empty)
            .Distinct()
            .ToArray();
        var now = DateTimeOffset.UtcNow;

        context.Notification.AddRange(recipients.Select(userId => new NotificationRecord
        {
            Id = Guid.NewGuid(),
            OrganizationId = organizationId,
            UserId = userId,
            Type = type,
            Title = title,
            Body = body,
            ResourceType = resourceType,
            ResourceId = resourceId,
            CreatedAt = now
        }));
    }

    public Task<List<NotificationDto>> GetForUserAsync(
        Guid userId,
        Guid organizationId,
        CancellationToken cancellationToken) =>
        context.Notification
            .AsNoTracking()
            .Where(notification =>
                notification.UserId == userId &&
                notification.OrganizationId == organizationId &&
                context.OrgMember.Any(member =>
                    member.OrganizationId == organizationId &&
                    member.UserId == userId))
            .OrderByDescending(notification => notification.CreatedAt)
            .Take(100)
            .Select(notification => new NotificationDto(
                notification.Id,
                notification.Type,
                notification.Title,
                notification.Body,
                notification.ResourceType,
                notification.ResourceId,
                notification.CreatedAt,
                notification.ReadAt))
            .ToListAsync(cancellationToken);

    public async Task<bool> MarkAsReadAsync(
        Guid notificationId,
        Guid userId,
        Guid organizationId,
        CancellationToken cancellationToken)
    {
        var notification = await context.Notification.FirstOrDefaultAsync(
            item =>
                item.Id == notificationId &&
                item.UserId == userId &&
                item.OrganizationId == organizationId &&
                context.OrgMember.Any(member =>
                    member.OrganizationId == organizationId &&
                    member.UserId == userId),
            cancellationToken);
        if (notification is null)
            return false;

        notification.ReadAt ??= DateTimeOffset.UtcNow;
        await context.SaveChangesAsync(cancellationToken);
        return true;
    }

    public async Task MarkAllAsReadAsync(
        Guid userId,
        Guid organizationId,
        CancellationToken cancellationToken)
    {
        var unreadNotifications = await context.Notification
            .Where(item =>
                item.UserId == userId &&
                item.OrganizationId == organizationId &&
                item.ReadAt == null &&
                context.OrgMember.Any(member =>
                    member.OrganizationId == organizationId &&
                    member.UserId == userId))
            .ToListAsync(cancellationToken);
        if (unreadNotifications.Count == 0)
            return;

        var now = DateTimeOffset.UtcNow;
        foreach (var notification in unreadNotifications)
            notification.ReadAt = now;

        await context.SaveChangesAsync(cancellationToken);
    }
}
