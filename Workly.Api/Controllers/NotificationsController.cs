using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Workly.Api.Dtos;
using Workly.Api.Services.Notifications;

namespace Workly.Api.Controllers;

[Authorize]
[ApiController]
[Route("api/notifications")]
public sealed class NotificationsController(
    INotificationService notificationService
) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<IEnumerable<NotificationDto>>> GetNotifications(
        [FromQuery] Guid organizationId,
        CancellationToken cancellationToken)
    {
        if (!TryGetUserId(out var userId))
            return Unauthorized();
        if (organizationId == Guid.Empty)
            return BadRequest(new { message = "A workspace is required." });

        return Ok(await notificationService.GetForUserAsync(
            userId,
            organizationId,
            cancellationToken));
    }

    [HttpPatch("{id:guid}/read")]
    public async Task<ActionResult> MarkAsRead(
        Guid id,
        [FromQuery] Guid organizationId,
        CancellationToken cancellationToken)
    {
        if (!TryGetUserId(out var userId))
            return Unauthorized();
        if (organizationId == Guid.Empty)
            return BadRequest(new { message = "A workspace is required." });

        var marked = await notificationService.MarkAsReadAsync(
            id,
            userId,
            organizationId,
            cancellationToken);
        return marked ? NoContent() : NotFound();
    }

    [HttpPatch("read-all")]
    public async Task<ActionResult> MarkAllAsRead(
        [FromQuery] Guid organizationId,
        CancellationToken cancellationToken)
    {
        if (!TryGetUserId(out var userId))
            return Unauthorized();
        if (organizationId == Guid.Empty)
            return BadRequest(new { message = "A workspace is required." });

        await notificationService.MarkAllAsReadAsync(
            userId,
            organizationId,
            cancellationToken);
        return NoContent();
    }

    private bool TryGetUserId(out Guid userId)
    {
        var claim = User.FindFirstValue(ClaimTypes.NameIdentifier) ??
                    User.FindFirstValue("sub");
        return Guid.TryParse(claim, out userId);
    }
}
